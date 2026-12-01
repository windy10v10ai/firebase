'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useCallback, useState } from 'react';

import LoginPanel from '@/app/components/LoginPanel';
import Notice from '@/app/components/Notice';
import PageHero from '@/app/components/PageHero';
import { ApiError } from '@/app/lib/api';
import { refreshDailyTask, type DailyTaskSnapshot } from '@/app/lib/daily-task';
import { dailyTaskQuery } from '@/app/lib/queries';

import { WarmPage } from '../property/PropertyShell';

import './daily-task.css';
import HistoryCard from './HistoryCard';
import TodayCard from './TodayCard';

type LoadResult =
  { status: 'failed'; httpStatus: number } | { status: 'ready'; snapshot: DailyTaskSnapshot };

const FAILURE_KEY: Record<number, string> = {
  403: 'private',
  404: 'noRecord',
};

export default function DailyTaskPage() {
  const t = useTranslations('dailyTask');
  const { steamId } = useParams<{ steamId: string }>();

  const queryClient = useQueryClient();
  const query = useQuery(dailyTaskQuery(steamId));
  const [refreshing, setRefreshing] = useState(false);
  const [refreshFailed, setRefreshFailed] = useState(false);

  // 个人主页入口卡会留下一份短缓存，任务页只认进页面之后请求到的，不先闪旧进度
  const fresh = query.isFetchedAfterMount;
  const loaded: LoadResult | null =
    fresh && query.isSuccess
      ? { status: 'ready', snapshot: query.data }
      : fresh && query.isError
        ? { status: 'failed', httpStatus: query.error instanceof ApiError ? query.error.status : 0 }
        : null;
  const snapshot = loaded?.status === 'ready' ? loaded.snapshot : null;

  const handleRefresh = useCallback(async () => {
    if (!snapshot) {
      return;
    }
    setRefreshing(true);
    setRefreshFailed(false);
    try {
      const next = await refreshDailyTask(steamId, snapshot.dayId);
      // 刷新的响应不带 history，手上那份仍然有效，不为了一次刷新重拉整页
      queryClient.setQueryData(dailyTaskQuery(steamId).queryKey, {
        ...next,
        history: next.history ?? snapshot.history,
      });
    } catch {
      setRefreshFailed(true);
    } finally {
      setRefreshing(false);
    }
  }, [queryClient, snapshot, steamId]);

  if (loaded?.status === 'failed') {
    // 页面不判断登录，看得到看不到由接口说了算
    const key = FAILURE_KEY[loaded.httpStatus] ?? 'failed';
    return (
      <WarmPage>
        <div className="warm-inner py-8">
          {loaded.httpStatus === 401 ? (
            <LoginPanel />
          ) : (
            <Notice title={t(`${key}.title`)}>
              <p className="text-content">{t(`${key}.description`)}</p>
            </Notice>
          )}
        </div>
      </WarmPage>
    );
  }

  return (
    <WarmPage busy={!snapshot}>
      {snapshot ? null : (
        <p role="status" className="sr-only">
          {t('loading')}
        </p>
      )}

      <PageHero
        image="/images/daily-task-hero.webp"
        desktop={{ zoom: '190px', ratio: 3, x: '0px', y: '-10px' }}
        mobile={{ zoom: '170px', x: '100%', y: '-6px', radius: '80%', strength: 0.92 }}
      >
        <h1 className="title-primary">{t('title')}</h1>
        <p className="pp-hero-intro">{t('intro')}</p>
      </PageHero>

      {/* 电脑宽度左栏今天、右栏历史，约 5:7；更窄时按 DOM 顺序单列 */}
      <div className="warm-inner pp-body">
        <div className="grid gap-4 lg:grid-cols-[5fr_7fr] lg:items-start lg:gap-6">
          <div className="lg:sticky lg:top-[calc(var(--header-height)+1.5rem)]">
            <TodayCard
              snapshot={snapshot}
              refreshing={refreshing}
              refreshFailed={refreshFailed}
              onRefresh={handleRefresh}
            />
          </div>
          <HistoryCard snapshot={snapshot} />
        </div>
      </div>
    </WarmPage>
  );
}
