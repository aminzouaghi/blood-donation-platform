import { BloodType, OrganizationType, RequestStatus } from '@prisma/client';
import { prisma } from '../lib/prisma.js';

export interface AdminAnalyticsDayPoint {
  date: string;
  orgsRegistered: number;
  requestsCreated: number;
  requestsFulfilled: number;
}

export interface AdminAnalyticsResponse {
  days: number;
  series: AdminAnalyticsDayPoint[];
  totals: {
    orgsRegistered: number;
    requestsCreated: number;
    requestsFulfilled: number;
  };
  orgTypes: {
    HOSPITAL: number;
    CTS: number;
  };
  bloodTypes: Array<{
    bloodType: BloodType;
    count: number;
  }>;
}

function toUtcDateKey(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export async function getAdminAnalytics(days: number = 14): Promise<AdminAnalyticsResponse> {
  const safeDays = Math.min(90, Math.max(7, Math.floor(days)));

  const now = new Date();
  const startDate = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - (safeDays - 1))
  );

  const [recentOrgs, activeOrgTypeGroups, recentRequests, bloodTypeGroups] =
    await Promise.all([
      prisma.organization.findMany({
        where: { createdAt: { gte: startDate } },
        select: { createdAt: true },
      }),
      prisma.organization.groupBy({
        by: ['type'],
        where: { archivedAt: null },
        _count: { _all: true },
      }),
      prisma.bloodRequest.findMany({
        where: { createdAt: { gte: startDate } },
        select: { createdAt: true, status: true },
      }),
      prisma.bloodRequest.groupBy({
        by: ['bloodType'],
        where: { createdAt: { gte: startDate } },
        _count: { _all: true },
      }),
    ]);

  const seriesMap = new Map<string, AdminAnalyticsDayPoint>();
  for (let i = 0; i < safeDays; i++) {
    const d = new Date(startDate.getTime() + i * 24 * 60 * 60 * 1000);
    const key = toUtcDateKey(d);
    seriesMap.set(key, {
      date: key,
      orgsRegistered: 0,
      requestsCreated: 0,
      requestsFulfilled: 0,
    });
  }

  let totalOrgsRegistered = 0;
  for (const org of recentOrgs) {
    const point = seriesMap.get(toUtcDateKey(org.createdAt));
    if (point) {
      point.orgsRegistered += 1;
      totalOrgsRegistered += 1;
    }
  }

  let totalRequestsCreated = 0;
  let totalRequestsFulfilled = 0;
  for (const req of recentRequests) {
    const point = seriesMap.get(toUtcDateKey(req.createdAt));
    if (point) {
      point.requestsCreated += 1;
      totalRequestsCreated += 1;
      if (
        req.status === RequestStatus.FULFILLED ||
        req.status === RequestStatus.CLOSED
      ) {
        point.requestsFulfilled += 1;
        totalRequestsFulfilled += 1;
      }
    }
  }

  const orgTypes = {
    HOSPITAL: 0,
    CTS: 0,
  };
  for (const group of activeOrgTypeGroups) {
    if (group.type === OrganizationType.HOSPITAL) {
      orgTypes.HOSPITAL = group._count._all;
    } else if (group.type === OrganizationType.CTS) {
      orgTypes.CTS = group._count._all;
    }
  }

  const bloodTypes = bloodTypeGroups
    .map((g) => ({
      bloodType: g.bloodType,
      count: g._count._all,
    }))
    .sort((a, b) => b.count - a.count);

  return {
    days: safeDays,
    series: Array.from(seriesMap.values()),
    totals: {
      orgsRegistered: totalOrgsRegistered,
      requestsCreated: totalRequestsCreated,
      requestsFulfilled: totalRequestsFulfilled,
    },
    orgTypes,
    bloodTypes,
  };
}
