'use client';

import Link from 'next/link';
import { useTranslation } from '@/lib/i18n/context';
import { SignOutButton } from '@/components/profile/sign-out-button';
import { Badge as UiBadge } from '@/components/ui/badge';
import type { Badge as BadgeType, Profile } from '@/types';

interface ProfileViewProps {
  user: { id: string; email?: string } | null;
  profile: Profile | null;
  allBadges: BadgeType[];
  earnedBadgeIds: string[];
}

export function ProfileView({
  user,
  profile,
  allBadges,
  earnedBadgeIds,
}: ProfileViewProps) {
  const { t } = useTranslation();

  if (!user) {
    return (
      <div className="p-4 max-w-md mx-auto text-center py-16 space-y-4">
        <span className="text-4xl">👤</span>
        <h1 className="text-xl font-bold">{t('profile.signInRequired', 'Sign In Required')}</h1>
        <p className="text-xs text-zinc-500">
          {t('profile.signInRequiredDesc', 'Sign in or continue as guest to view your points, badges, and civic rank.')}
        </p>
        <Link
          href="/login"
          className="inline-block rounded-xl bg-cyan-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-cyan-700 transition"
        >
          {t('nav.signIn', 'Sign In')}
        </Link>
      </div>
    );
  }

  const earnedSet = new Set(earnedBadgeIds);
  const points = profile?.points || 0;

  return (
    <div className="p-4 space-y-6 max-w-xl mx-auto">
      <h1 className="text-xl font-bold tracking-tight">
        {t('profile.title', 'Citizen Profile')}
      </h1>

      {/* User Hero Card */}
      <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/50 p-5 space-y-4 shadow-sm">
        <div className="flex items-center gap-4">
          <div className="h-16 w-16 bg-cyan-100 dark:bg-cyan-900/60 text-cyan-600 dark:text-cyan-400 rounded-2xl flex items-center justify-center text-3xl font-bold flex-shrink-0">
            {profile?.avatar_url ? (
              <img
                src={profile.avatar_url}
                alt="Avatar"
                className="h-full w-full rounded-2xl object-cover"
              />
            ) : (
              <span>👤</span>
            )}
          </div>
          <div className="min-w-0 space-y-1">
            <div className="flex items-center gap-2">
              <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                {profile?.name || user.email?.split('@')[0] || t('profile.activeCitizen', 'Active Citizen')}
              </h2>
              <UiBadge variant="info">
                {profile?.role ? profile.role.toUpperCase() : 'CITIZEN'}
              </UiBadge>
            </div>
            <p className="text-xs text-zinc-500 truncate">
              {user.email || t('profile.guestAccount', 'Guest Anonymous Account')}
            </p>
          </div>
        </div>

        {/* Points tally */}
        <div className="grid grid-cols-2 gap-3 pt-2 border-t border-zinc-100 dark:border-zinc-800">
          <div className="rounded-xl bg-zinc-50 dark:bg-zinc-800/40 p-3 text-center">
            <p className="text-2xl font-black text-cyan-600">{points}</p>
            <p className="text-[11px] font-medium text-zinc-500">
              {t('profile.citizenPoints', 'Citizen Points')}
            </p>
          </div>
          <div className="rounded-xl bg-zinc-50 dark:bg-zinc-800/40 p-3 text-center">
            <p className="text-2xl font-black text-amber-500">
              {earnedSet.size} / {allBadges.length}
            </p>
            <p className="text-[11px] font-medium text-zinc-500">
              {t('profile.badgesUnlocked', 'Badges Unlocked')}
            </p>
          </div>
        </div>
      </div>

      {/* Badges Section */}
      <div className="space-y-3">
        <div>
          <h2 className="text-sm font-semibold tracking-tight text-zinc-900 dark:text-zinc-100">
            {t('profile.availableBadges', 'Civic Achievements & Badges')}
          </h2>
          <p className="text-xs text-zinc-500">
            Earn points by reporting issues, upvoting, and verifying community fixes.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {allBadges.map((badge) => {
            const isEarned = earnedSet.has(badge.id);
            return (
              <div
                key={badge.id}
                className={`flex items-center gap-3 rounded-xl border p-3.5 transition ${
                  isEarned
                    ? 'border-cyan-500/40 bg-cyan-50/20 dark:bg-cyan-950/20 shadow-sm'
                    : 'border-zinc-200 dark:border-zinc-800/80 bg-zinc-50/40 dark:bg-zinc-900/20 opacity-60'
                }`}
              >
                <span className="text-3xl flex-shrink-0">{badge.icon || '🏅'}</span>
                <div className="min-w-0 space-y-0.5">
                  <div className="flex items-center gap-2">
                    <p className="text-xs font-bold text-zinc-800 dark:text-zinc-200">
                      {badge.name}
                    </p>
                    {isEarned ? (
                      <span className="text-[10px] text-green-600 font-bold">UNLOCKED</span>
                    ) : (
                      <span className="text-[10px] text-zinc-400">{badge.points_required} pts</span>
                    )}
                  </div>
                  <p className="text-[11px] text-zinc-500 line-clamp-1">
                    {badge.description}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Role specific links if officer or admin */}
      {(profile?.role === 'officer' || profile?.role === 'admin' || profile?.role === 'dept_admin') && (
        <div className="rounded-xl border border-cyan-200 dark:border-cyan-900/50 bg-cyan-50/30 dark:bg-cyan-950/20 p-4 space-y-2">
          <p className="text-xs font-semibold text-cyan-800 dark:text-cyan-300">
            Staff Portal Access
          </p>
          <div className="flex gap-2">
            <Link
              href="/officer"
              className="text-xs font-semibold rounded-lg bg-cyan-600 text-white px-3 py-1.5 hover:bg-cyan-700 transition"
            >
              Officer Dashboard →
            </Link>
            {profile.role === 'admin' && (
              <Link
                href="/admin"
                className="text-xs font-semibold rounded-lg border border-cyan-600 text-cyan-600 dark:text-cyan-400 px-3 py-1.5 hover:bg-cyan-50 dark:hover:bg-cyan-950/40 transition"
              >
                Admin Panel →
              </Link>
            )}
          </div>
        </div>
      )}

      {/* Sign Out */}
      <div className="pt-2">
        <SignOutButton />
      </div>
    </div>
  );
}
