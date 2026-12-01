'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useCallback, useMemo, useState, type ReactNode } from 'react';

import LoginPanel from '@/app/components/LoginPanel';
import Notice from '@/app/components/Notice';
import OwnerBackLink from '@/app/components/OwnerBackLink';
import PrivateProfileNotice from '@/app/components/PrivateProfileNotice';
import Skeleton from '@/app/components/ui/skeleton';
import { ApiError } from '@/app/lib/api';
import { useIsSelf } from '@/app/lib/auth';
import {
  AWAKEN_MEMBER_POINT_COST,
  AWAKEN_RANDOM_CANDIDATE_COUNT,
  AWAKEN_RANDOM_MEMBER_POINT_COST,
  AWAKEN_RANDOM_SEASON_POINT_COST,
  AWAKEN_SEASON_POINT_COST,
  awakenHero,
  ensureRandomCandidates,
  pickRandomCandidates,
} from '@/app/lib/awaken';
import { applyPlayerWrite, playerAwakeningQuery } from '@/app/lib/queries';
import { AWAKEN_HEROES, type AwakenHero } from '@/config/awaken';

import AwakenCard from './AwakenCard';
import AwakenDialog from './AwakenDialog';
import AwakenRules from './AwakenRules';
import {
  AwakenBody,
  AwakenHeader,
  AwakenPage,
  CARD_GRID_CLASS,
  CardPanel,
  Stat,
  StatRow,
} from './AwakenShell';
import CandidatesDialog from './CandidatesDialog';
import RandomCard from './RandomCard';

import type { PlayerInfo } from '@/app/lib/player-info';

type LoadResult = { status: 'failed'; httpStatus: number } | { status: 'ready'; info: PlayerInfo };

const FAILURE_KEY: Record<number, string> = {
  404: 'noRecord',
};

const HERO_BY_NAME = new Map(AWAKEN_HEROES.map((hero) => [hero.heroName, hero]));
const ALL_HERO_NAMES = AWAKEN_HEROES.map((hero) => hero.heroName);
// 随机卡拼贴的三张立绘固定挑选：压暗成灰后仍好看，最新上线的几个不一定适合当卡面
const RANDOM_PREVIEW = [
  'npc_dota_hero_skywrath_mage',
  'npc_dota_hero_legion_commander',
  'npc_dota_hero_sniper',
]
  .map((name) => HERO_BY_NAME.get(name))
  .filter((hero) => !!hero);

export default function AwakenRoute() {
  const t = useTranslations('awaken');
  const { steamId } = useParams<{ steamId: string }>();
  const isSelf = useIsSelf(steamId);

  const queryClient = useQueryClient();
  const query = useQuery(playerAwakeningQuery(steamId));
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState<string | null>(null);
  // 打开详情的英雄，以及它是不是从随机候选点进来的（决定按钮上的价格）
  const [target, setTarget] = useState<{ hero: AwakenHero; fromRandom: boolean } | null>(null);
  const [candidatesOpen, setCandidatesOpen] = useState(false);
  const [candidates, setCandidates] = useState<AwakenHero[]>([]);

  const loaded: LoadResult | null = query.data
    ? { status: 'ready', info: query.data }
    : query.isError
      ? { status: 'failed', httpStatus: query.error instanceof ApiError ? query.error.status : 0 }
      : null;

  /** 请求失败后重新拉一次，免得界面停在已经不成立的数值上 */
  const resync = useCallback(async () => {
    // 连重新拉取都失败时保留原画面，错误提示已经给过了
    await queryClient.refetchQueries({ queryKey: playerAwakeningQuery(steamId).queryKey });
  }, [queryClient, steamId]);

  const awakenedNames = useMemo(() => query.data?.awakenedHeroes ?? [], [query.data]);

  const handleRandom = useCallback(async () => {
    const picked = pickRandomCandidates(ALL_HERO_NAMES, awakenedNames);
    if (picked.length < AWAKEN_RANDOM_CANDIDATE_COUNT) {
      return;
    }
    setFailed(null);
    setCandidates([]);
    setCandidatesOpen(true);
    try {
      const response = await ensureRandomCandidates(steamId, picked);
      // 必须用接口返回的候选：账号里已有未认领的候选时接口忽略上传值、原样返回旧的那份
      setCandidates(response.candidates.map((name) => HERO_BY_NAME.get(name)).filter((h) => !!h));
    } catch {
      setCandidatesOpen(false);
      setFailed('random');
    }
  }, [awakenedNames, steamId]);

  const handleConfirm = useCallback(
    async (useMemberPoint: boolean) => {
      if (!target) {
        return;
      }
      setBusy(true);
      setFailed(null);
      try {
        const info = await awakenHero(steamId, target.hero.heroName, useMemberPoint);
        void applyPlayerWrite(queryClient, steamId, playerAwakeningQuery(steamId).queryKey, info);
        setTarget(null);
        setCandidatesOpen(false);
        setCandidates([]);
      } catch {
        setFailed('unlock');
        setTarget(null);
        await resync();
      } finally {
        setBusy(false);
      }
    },
    [queryClient, resync, steamId, target],
  );

  if (loaded?.status === 'failed') {
    // 页面不判断登录，看得到看不到由接口说了算
    let content: ReactNode;
    if (loaded.httpStatus === 401) {
      content = <LoginPanel />;
    } else if (loaded.httpStatus === 403) {
      content = <PrivateProfileNotice />;
    } else {
      const key = FAILURE_KEY[loaded.httpStatus] ?? 'failed';
      content = (
        <Notice title={t(`${key}.title`)}>
          <p className="text-content">{t(`${key}.description`)}</p>
        </Notice>
      );
    }
    return (
      <AwakenPage>
        <div className="warm-inner py-8">{content}</div>
      </AwakenPage>
    );
  }

  const info = loaded?.info ?? null;
  const awakenedSet = new Set(awakenedNames);
  const remaining = AWAKEN_HEROES.length - awakenedSet.size;
  const canAffordDirect =
    !!info &&
    ((info.useableSeasonPoint ?? 0) >= AWAKEN_SEASON_POINT_COST ||
      (info.useableMemberPoint ?? 0) >= AWAKEN_MEMBER_POINT_COST);
  const canAffordRandom =
    !!info &&
    ((info.useableSeasonPoint ?? 0) >= AWAKEN_RANDOM_SEASON_POINT_COST ||
      (info.useableMemberPoint ?? 0) >= AWAKEN_RANDOM_MEMBER_POINT_COST);
  const poolShort = !!info && remaining < AWAKEN_RANDOM_CANDIDATE_COUNT;

  return (
    <AwakenPage busy={!info}>
      {info ? null : (
        <p role="status" className="sr-only">
          {t('loading')}
        </p>
      )}
      <AwakenHeader above={isSelf ? null : <OwnerBackLink steamId={steamId} />}>
        {isSelf ? <AwakenRules placement="hero" /> : null}
      </AwakenHeader>

      <AwakenBody>
        {isSelf ? <AwakenRules placement="panel" /> : null}

        <StatRow>
          <Stat
            label={t('stats.awakened')}
            first={isSelf}
            alone={!isSelf}
            suffix={
              // 加载中整块代替数字与总数：总数虽然是常量，分开显示会让它先到、数字后到
              info ? t('stats.awakenedTotal', { total: AWAKEN_HEROES.length }) : null
            }
          >
            {info ? (
              <span className="text-heading">{awakenedSet.size}</span>
            ) : (
              <Skeleton>
                0
                <span className="ml-1 text-sm">
                  {t('stats.awakenedTotal', { total: AWAKEN_HEROES.length })}
                </span>
              </Skeleton>
            )}
          </Stat>
          {isSelf ? (
            <>
              <Stat label={t('stats.battlePoint')}>
                <span className="text-season">
                  {info ? (
                    (info.useableSeasonPoint ?? 0).toLocaleString()
                  ) : (
                    <Skeleton>00,000</Skeleton>
                  )}
                </span>
              </Stat>
              <Stat label={t('stats.memberPoint')}>
                <span className="text-member-strong">
                  {info ? (
                    (info.useableMemberPoint ?? 0).toLocaleString()
                  ) : (
                    <Skeleton>00,000</Skeleton>
                  )}
                </span>
              </Stat>
            </>
          ) : null}
        </StatRow>

        {failed ? (
          <p role="alert" className="card-container border-danger/40 p-4 text-sm text-danger">
            {t(`error.${failed}`)}
          </p>
        ) : null}

        {isSelf ? null : info && awakenedSet.size === 0 ? (
          <p className="text-muted">{t('emptyOthers')}</p>
        ) : (
          // 别人只关心他觉醒了哪些，未觉醒的卡对访客只是噪音
          <CardPanel>
            <div className={CARD_GRID_CLASS}>
              {AWAKEN_HEROES.filter((hero) => awakenedSet.has(hero.heroName)).map((hero) => (
                <AwakenCard key={hero.heroName} hero={hero} unlocked tooPoor={false} busy={false} />
              ))}
            </div>
          </CardPanel>
        )}

        {isSelf ? (
          <CardPanel>
            <div className={CARD_GRID_CLASS}>
              <RandomCard
                preview={RANDOM_PREVIEW}
                enabled={!busy && canAffordRandom && !poolShort}
                poolShort={poolShort}
                onClick={handleRandom}
              />
              {AWAKEN_HEROES.map((hero) => (
                <AwakenCard
                  key={hero.heroName}
                  hero={hero}
                  unlocked={info ? awakenedSet.has(hero.heroName) : null}
                  tooPoor={!!info && !canAffordDirect}
                  busy={busy}
                  onOpen={(picked) => setTarget({ hero: picked, fromRandom: false })}
                />
              ))}
            </div>
          </CardPanel>
        ) : null}
      </AwakenBody>

      <CandidatesDialog
        open={candidatesOpen}
        candidates={candidates}
        rollPool={AWAKEN_HEROES}
        onSelect={(hero) => setTarget({ hero, fromRandom: true })}
        onClose={() => setCandidatesOpen(false)}
      />

      {info && isSelf ? (
        <AwakenDialog
          hero={target?.hero ?? null}
          unlocked={target ? awakenedSet.has(target.hero.heroName) : false}
          fromRandom={target?.fromRandom ?? false}
          busy={busy}
          useableSeasonPoint={info.useableSeasonPoint ?? 0}
          useableMemberPoint={info.useableMemberPoint ?? 0}
          onClose={() => setTarget(null)}
          onConfirm={handleConfirm}
        />
      ) : null}
    </AwakenPage>
  );
}
