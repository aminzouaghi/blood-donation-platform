import { useState, useEffect, useRef, type FC } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import {
  LogIn,
  Heart,
  Building2,
  LogOut,
  Menu,
  X,
  User,
  LayoutDashboard,
} from 'lucide-react';
import nabdLogo from '../assets/nabd-logo.png';
import { useAuth } from '../context/AuthContext';
import { Button, Badge } from './ui';

export const Navbar: FC = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const getRoleLabel = (role: string) => {
    switch (role) {
      case 'SUPER_ADMIN':
        return 'مشرف عام';
      case 'ORG_MANAGER':
        return 'مدير مؤسسة';
      case 'ORG_STAFF':
        return 'طاقم طبي';
      case 'DONOR':
        return 'متبرع';
      default:
        return role;
    }
  };

  const getBadgeVariant = (_role: string): 'neutral' => {
    return 'neutral';
  };

  const isCurrent = (path: string) => location.pathname === path;

  // Close menu on path change
  useEffect(() => {
    setIsMenuOpen(false);
  }, [location.pathname]);

  // Handle escape key to close menu
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsMenuOpen(false);
      }
    };
    if (isMenuOpen) {
      window.addEventListener('keydown', handleKeyDown);
    }
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isMenuOpen]);

  // Handle click outside to close menu
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setIsMenuOpen(false);
      }
    };
    if (isMenuOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isMenuOpen]);

  return (
    <header className="sticky top-0 z-50 w-full bg-surface/90 backdrop-blur-md border-b border-border-subtle shadow-sm transition-colors">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 lg:h-auto lg:min-h-[72px] lg:py-3.5 flex items-center justify-between gap-4">
        {/* Brand Logo & Name */}
        <div className="flex items-center gap-3">
          <Link
            to="/"
            aria-label="نبض - الصفحة الرئيسية"
            className="flex items-center whitespace-nowrap group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500/30 focus-visible:ring-offset-2 rounded-xl px-1 py-0.5"
          >
            <img
              src={nabdLogo}
              alt="نبض - معاً لإنقاذ الحياة"
              className="h-10 sm:h-11 lg:h-12 w-auto object-contain shrink-0 group-hover:scale-[1.02] transition-transform"
            />
          </Link>
        </div>

        {/* Landing Page Section Links (Desktop only on /) */}
        {isCurrent('/') && !user && (
          <nav aria-label="أقسام الصفحة الرئيسية" className="hidden lg:flex items-center gap-6 text-sm font-semibold text-ink-muted">
            <a href="#about" className="hover:text-primary-600 transition-colors py-2">
              عن المنصة
            </a>
            <a href="#how-it-works" className="hover:text-primary-600 transition-colors py-2">
              كيف تعمل؟
            </a>
            <a href="#for-orgs" className="hover:text-primary-600 transition-colors py-2">
              للمؤسسات
            </a>
            <a href="#faq" className="hover:text-primary-600 transition-colors py-2">
              الأسئلة الشائعة
            </a>
          </nav>
        )}

        {/* Desktop Navigation & Actions (Hidden below lg, visible on lg+ to prevent button squeeze) */}
        <div className="hidden lg:flex items-center gap-3">
          {user ? (
            <div className="flex items-center gap-4 whitespace-nowrap">
              {!isCurrent('/dashboard') && (
                <Button
                  variant="primary"
                  size="md"
                  onClick={() => navigate('/dashboard')}
                  icon={<LayoutDashboard className="w-4 h-4" />}
                  className="min-h-11 px-4 text-sm font-semibold gap-2"
                >
                  لوحة التحكم
                </Button>
              )}
              <div className="flex items-center gap-3 pe-4 border-e border-border-subtle">
                <div className="w-10 h-10 rounded-xl bg-app border border-border-subtle flex items-center justify-center shrink-0 text-ink-muted shadow-sm">
                  <User className="w-5 h-5 text-ink-helper" />
                </div>
                <div className="flex flex-col items-start text-start">
                  <span className="text-sm font-bold text-ink leading-tight max-w-[220px] truncate" title={user.email}>
                    {user.email}
                  </span>
                  <div className="mt-1">
                    <Badge variant={getBadgeVariant(user.role)} size="sm" dot>
                      {getRoleLabel(user.role)}
                    </Badge>
                  </div>
                </div>
              </div>

              <Button
                variant="outline"
                size="md"
                onClick={handleLogout}
                icon={<LogOut className="w-5 h-5 text-ink-muted group-hover:text-danger-600 transition-colors" />}
                className="min-h-11 px-5 text-base font-semibold gap-2 text-ink hover:text-danger-700 hover:bg-danger-50 hover:border-danger-200 transition-colors group"
              >
                تسجيل الخروج
              </Button>
            </div>
          ) : (
            <div className="flex items-center gap-3">
              {/* 1. Primary: تسجيل متبرع (The ONLY solid red button in the bar) */}
              <Button
                variant="primary"
                size="md"
                onClick={() => navigate('/register-donor')}
                aria-current={isCurrent('/register-donor') ? 'page' : undefined}
                icon={<Heart className="w-5 h-5" />}
                className="min-h-11 px-5 text-base font-semibold gap-2 shadow-primary"
              >
                تسجيل متبرع
              </Button>

              {/* 2. Outline: تسجيل الدخول (Calm active state on /login, Outline on other pages) */}
              <Button
                variant={isCurrent('/login') ? 'ghost' : 'outline'}
                size="md"
                onClick={() => navigate('/login')}
                aria-current={isCurrent('/login') ? 'page' : undefined}
                icon={<LogIn className="w-5 h-5" />}
                className={`min-h-11 px-5 text-base font-semibold gap-2 transition-all ${
                  isCurrent('/login')
                    ? 'bg-primary-50 text-primary-700 border border-primary-200 hover:bg-primary-100 hover:text-primary-800 hover:border-primary-300'
                    : 'bg-surface border border-border-subtle text-ink hover:bg-app hover:text-primary-600 hover:border-primary-200'
                }`}
              >
                تسجيل الدخول
              </Button>

              {/* 3. Secondary: تسجيل مؤسسة صحية (Teal #0F766E with white text) */}
              <Button
                variant={isCurrent('/register-org') ? 'ghost' : 'secondary'}
                size="md"
                onClick={() => navigate('/register-org')}
                aria-current={isCurrent('/register-org') ? 'page' : undefined}
                icon={<Building2 className="w-5 h-5" />}
                className={`min-h-11 px-5 text-base font-semibold gap-2 transition-all ${
                  isCurrent('/register-org')
                    ? 'bg-primary-50 text-primary-700 border border-primary-200 hover:bg-primary-100'
                    : 'shadow-secondary'
                }`}
              >
                تسجيل مؤسسة صحية
              </Button>
            </div>
          )}
        </div>

        {/* Mobile Menu Button (Visible below lg, strictly <= 64px bar height) */}
        <div className="flex lg:hidden items-center">
          <button
            type="button"
            onClick={() => setIsMenuOpen((prev) => !prev)}
            aria-label="قائمة التنقل الرئيسية"
            aria-expanded={isMenuOpen}
            aria-controls="mobile-nav-menu"
            className="w-11 h-11 min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-ink hover:bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 transition-colors"
          >
            {isMenuOpen ? (
              <X className="w-6 h-6 text-ink" />
            ) : (
              <Menu className="w-6 h-6 text-ink" />
            )}
          </button>
        </div>
      </div>

      {/* Mobile Dropdown Drawer */}
      {isMenuOpen && (
        <div
          id="mobile-nav-menu"
          ref={menuRef}
          className="lg:hidden border-b border-border-subtle bg-surface/98 backdrop-blur-lg px-4 py-4 space-y-3 shadow-elevated animate-in fade-in slide-in-from-top-2 duration-150"
        >
          {user ? (
            <div className="space-y-3">
              <div className="p-3.5 rounded-xl bg-app border border-border-subtle flex flex-col gap-1.5">
                <span className="text-xs text-ink-helper font-medium">الحساب الحالي:</span>
                <span className="text-sm font-bold text-ink truncate">{user.email}</span>
                <div className="mt-1">
                  <Badge variant={getBadgeVariant(user.role)} size="sm" dot>
                    {getRoleLabel(user.role)}
                  </Badge>
                </div>
              </div>

              {!isCurrent('/dashboard') && (
                <Button
                  variant="primary"
                  size="lg"
                  onClick={() => {
                    setIsMenuOpen(false);
                    navigate('/dashboard');
                  }}
                  icon={<LayoutDashboard className="w-5 h-5" />}
                  className="w-full min-h-[48px] justify-center text-base font-semibold gap-2"
                >
                  لوحة التحكم
                </Button>
              )}

              <Button
                variant="outline"
                size="lg"
                onClick={() => {
                  setIsMenuOpen(false);
                  handleLogout();
                }}
                icon={<LogOut className="w-5 h-5 text-danger-600" />}
                className="w-full min-h-[48px] justify-center text-base font-semibold text-danger-700 hover:bg-danger-50 border-danger-200"
              >
                تسجيل الخروج
              </Button>
            </div>
          ) : (
            <div className="flex flex-col gap-2.5">
              {/* 1. Primary: تسجيل متبرع */}
              <Button
                variant="primary"
                size="lg"
                onClick={() => {
                  setIsMenuOpen(false);
                  navigate('/register-donor');
                }}
                aria-current={isCurrent('/register-donor') ? 'page' : undefined}
                icon={<Heart className="w-5 h-5" />}
                className="w-full min-h-[48px] justify-center text-base font-semibold gap-2 shadow-primary"
              >
                تسجيل متبرع
              </Button>

              {/* 2. Outline: تسجيل الدخول */}
              <Button
                variant={isCurrent('/login') ? 'ghost' : 'outline'}
                size="lg"
                onClick={() => {
                  setIsMenuOpen(false);
                  navigate('/login');
                }}
                aria-current={isCurrent('/login') ? 'page' : undefined}
                icon={<LogIn className="w-5 h-5" />}
                className={`w-full min-h-[48px] justify-center text-base font-semibold gap-2 ${
                  isCurrent('/login')
                    ? 'bg-primary-50 text-primary-700 border border-primary-200 hover:bg-primary-100'
                    : 'bg-surface border border-border-subtle text-ink hover:bg-app hover:text-primary-600'
                }`}
              >
                تسجيل الدخول
              </Button>

              {/* 3. Secondary: تسجيل مؤسسة صحية */}
              <Button
                variant={isCurrent('/register-org') ? 'ghost' : 'secondary'}
                size="lg"
                onClick={() => {
                  setIsMenuOpen(false);
                  navigate('/register-org');
                }}
                aria-current={isCurrent('/register-org') ? 'page' : undefined}
                icon={<Building2 className="w-5 h-5" />}
                className={`w-full min-h-[48px] justify-center text-base font-semibold gap-2 ${
                  isCurrent('/register-org')
                    ? 'bg-primary-50 text-primary-700 border border-primary-200 hover:bg-primary-100'
                    : 'shadow-secondary'
                }`}
              >
                تسجيل مؤسسة صحية
              </Button>
            </div>
          )}
        </div>
      )}
    </header>
  );
};
