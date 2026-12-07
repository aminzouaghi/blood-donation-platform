-- ====================================================================
-- Blood Network (منصة شبكة الدم) - PostgreSQL Schema (Raw SQL)
-- Step 1 Database Schema with Enums, Constraints, Indexes & Haversine
-- ====================================================================

-- Enable pgcrypto for gen_random_uuid()
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ----------------------------------------------------
-- 1. ENUMS
-- ----------------------------------------------------
DO $$ BEGIN
    CREATE TYPE role_enum AS ENUM ('SUPER_ADMIN', 'ORG_MANAGER', 'ORG_STAFF', 'DONOR');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    CREATE TYPE organization_type_enum AS ENUM ('HOSPITAL', 'CTS');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    CREATE TYPE blood_type_enum AS ENUM ('A_POS', 'A_NEG', 'B_POS', 'B_NEG', 'AB_POS', 'AB_NEG', 'O_POS', 'O_NEG');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    CREATE TYPE urgency_level_enum AS ENUM ('LOW', 'MEDIUM', 'HIGH', 'CRITICAL');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    CREATE TYPE compatibility_mode_enum AS ENUM ('COMPATIBLE', 'EXACT');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    CREATE TYPE request_status_enum AS ENUM ('OPEN', 'FULFILLED', 'CLOSED', 'CANCELLED');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    CREATE TYPE recipient_type_enum AS ENUM ('ORGANIZATION', 'DONOR');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    CREATE TYPE org_response_status_enum AS ENUM ('OFFERED', 'RESERVED', 'CONFIRMED', 'EXPIRED', 'REJECTED', 'CANCELLED');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    CREATE TYPE donor_response_status_enum AS ENUM ('PENDING', 'ACCEPTED', 'DECLINED');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

-- ----------------------------------------------------
-- 2. GEOGRAPHY & WILAYAS
-- ----------------------------------------------------
CREATE TABLE IF NOT EXISTS wilayas (
    code INT PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    name_ar VARCHAR(100) NOT NULL
);

CREATE TABLE IF NOT EXISTS wilaya_neighbors (
    wilaya_code INT NOT NULL REFERENCES wilayas(code) ON DELETE CASCADE,
    neighbor_code INT NOT NULL REFERENCES wilayas(code) ON DELETE CASCADE,
    PRIMARY KEY (wilaya_code, neighbor_code)
);

-- ----------------------------------------------------
-- 3. ORGANIZATIONS & USERS
-- ----------------------------------------------------
CREATE TABLE IF NOT EXISTS organizations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(255) NOT NULL,
    type organization_type_enum NOT NULL,
    wilaya_code INT NOT NULL REFERENCES wilayas(code),
    lat DOUBLE PRECISION NOT NULL,
    lng DOUBLE PRECISION NOT NULL,
    phone VARCHAR(50) NOT NULL,
    is_verified BOOLEAN NOT NULL DEFAULT FALSE,
    suspended_at TIMESTAMPTZ,
    archived_at TIMESTAMPTZ,
    archive_reason VARCHAR(300),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email VARCHAR(255) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    role role_enum NOT NULL,
    organization_id UUID REFERENCES organizations(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS donors (
    user_id UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    blood_type blood_type_enum NOT NULL,
    wilaya_code INT NOT NULL REFERENCES wilayas(code),
    lat DOUBLE PRECISION NOT NULL,
    lng DOUBLE PRECISION NOT NULL,
    phone VARCHAR(50) NOT NULL,
    is_available BOOLEAN NOT NULL DEFAULT TRUE,
    last_donation_date DATE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ----------------------------------------------------
-- 4. BLOOD STOCK
-- ----------------------------------------------------
CREATE TABLE IF NOT EXISTS blood_stock (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    blood_type blood_type_enum NOT NULL,
    units_available INT NOT NULL DEFAULT 0,
    last_updated_by_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_units_available_positive CHECK (units_available >= 0),
    CONSTRAINT uq_organization_blood_type UNIQUE (organization_id, blood_type)
);

-- ----------------------------------------------------
-- 5. BLOOD REQUESTS & ALERTS
-- ----------------------------------------------------
CREATE TABLE IF NOT EXISTS blood_requests (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    blood_type blood_type_enum NOT NULL,
    units_needed INT NOT NULL,
    units_confirmed INT NOT NULL DEFAULT 0,
    urgency urgency_level_enum NOT NULL,
    compatibility_mode compatibility_mode_enum NOT NULL DEFAULT 'COMPATIBLE',
    status request_status_enum NOT NULL DEFAULT 'OPEN',
    current_round INT NOT NULL DEFAULT 1,
    current_radius_km DOUBLE PRECISION NOT NULL DEFAULT 20.0,
    round_started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    cancellation_reason TEXT,
    cancelled_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_units_needed_positive CHECK (units_needed > 0),
    CONSTRAINT chk_units_confirmed_valid CHECK (units_confirmed >= 0 AND units_confirmed <= units_needed),
    CONSTRAINT chk_current_round_range CHECK (current_round BETWEEN 1 AND 4)
);

CREATE TABLE IF NOT EXISTS request_alerts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    request_id UUID NOT NULL REFERENCES blood_requests(id) ON DELETE CASCADE,
    round INT NOT NULL,
    recipient_type recipient_type_enum NOT NULL,
    recipient_id UUID NOT NULL,
    sent_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    read_at TIMESTAMPTZ,
    -- Enforce requirement: Never alert the same recipient twice for the same request
    CONSTRAINT uq_request_recipient UNIQUE (request_id, recipient_type, recipient_id)
);

-- ----------------------------------------------------
-- 6. RESPONSES & DONATIONS
-- ----------------------------------------------------
CREATE TABLE IF NOT EXISTS org_responses (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    request_id UUID NOT NULL REFERENCES blood_requests(id) ON DELETE CASCADE,
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    blood_type blood_type_enum NOT NULL,
    units_offered INT NOT NULL,
    status org_response_status_enum NOT NULL DEFAULT 'OFFERED',
    reserved_at TIMESTAMPTZ,
    expires_at TIMESTAMPTZ,
    confirmed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_units_offered_positive CHECK (units_offered > 0),
    CONSTRAINT uq_request_org UNIQUE (request_id, organization_id)
);

CREATE TABLE IF NOT EXISTS donor_responses (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    request_id UUID NOT NULL REFERENCES blood_requests(id) ON DELETE CASCADE,
    donor_id UUID NOT NULL REFERENCES donors(user_id) ON DELETE CASCADE,
    status donor_response_status_enum NOT NULL DEFAULT 'PENDING',
    responded_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    phone_disclosed_at TIMESTAMPTZ,
    CONSTRAINT uq_request_donor UNIQUE (request_id, donor_id)
);

CREATE TABLE IF NOT EXISTS donations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    donor_id UUID NOT NULL REFERENCES donors(user_id) ON DELETE CASCADE,
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    request_id UUID REFERENCES blood_requests(id) ON DELETE SET NULL,
    units INT NOT NULL DEFAULT 1,
    donated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    confirmed_by UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    CONSTRAINT chk_units_donated_positive CHECK (units > 0)
);

-- ----------------------------------------------------
-- 7. APP SETTINGS & AUDIT LOGS
-- ----------------------------------------------------
CREATE TABLE IF NOT EXISTS app_settings (
    key VARCHAR(100) PRIMARY KEY,
    value VARCHAR(255) NOT NULL,
    description TEXT,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS audit_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    actor_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    entity_name VARCHAR(50) NOT NULL,
    entity_id UUID NOT NULL,
    action VARCHAR(50) NOT NULL,
    old_values JSONB,
    new_values JSONB,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ----------------------------------------------------
-- 8. PERFORMANCE INDEXES
-- ----------------------------------------------------
-- Spatial coordinate lookup indexes
CREATE INDEX IF NOT EXISTS idx_organizations_lat_lng ON organizations (lat, lng);
CREATE INDEX IF NOT EXISTS idx_organizations_archived_at ON organizations (archived_at);
CREATE INDEX IF NOT EXISTS idx_donors_lat_lng ON donors (lat, lng);

-- Matching lookup indexes
CREATE INDEX IF NOT EXISTS idx_donors_matching ON donors (is_available, blood_type);
CREATE INDEX IF NOT EXISTS idx_blood_stock_lookup ON blood_stock (blood_type, units_available);
CREATE INDEX IF NOT EXISTS idx_blood_requests_status_urgency ON blood_requests (status, urgency);
CREATE INDEX IF NOT EXISTS idx_request_alerts_recipient ON request_alerts (recipient_id, recipient_type);
CREATE INDEX IF NOT EXISTS idx_org_responses_active_reserved ON org_responses (organization_id, blood_type, status, expires_at);
CREATE INDEX IF NOT EXISTS idx_audit_logs_entity ON audit_logs (entity_name, entity_id);

-- ----------------------------------------------------
-- 9. HAVERSINE DISTANCE FUNCTION (KILOMETERS)
-- ----------------------------------------------------
CREATE OR REPLACE FUNCTION calculate_distance_km(
    lat1 DOUBLE PRECISION,
    lon1 DOUBLE PRECISION,
    lat2 DOUBLE PRECISION,
    lon2 DOUBLE PRECISION
) RETURNS DOUBLE PRECISION AS $$
DECLARE
    r CONSTANT DOUBLE PRECISION := 6371.0; -- Earth mean radius in km
    dlat DOUBLE PRECISION;
    dlon DOUBLE PRECISION;
    a DOUBLE PRECISION;
    c DOUBLE PRECISION;
BEGIN
    dlat := radians(lat2 - lat1);
    dlon := radians(lon2 - lon1);
    a := sin(dlat / 2.0)^2 + cos(radians(lat1)) * cos(radians(lat2)) * sin(dlon / 2.0)^2;
    -- Clamp a to prevent floating-point anomalies from exceeding 1.0
    IF a > 1.0 THEN
        a := 1.0;
    END IF;
    c := 2.0 * asin(sqrt(a));
    RETURN r * c;
END;
$$ LANGUAGE plpgsql IMMUTABLE PARALLEL SAFE;
