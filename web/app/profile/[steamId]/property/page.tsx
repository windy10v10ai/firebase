'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import InfoPopover from '@/app/components/InfoPopover';
import LoginPanel from '@/app/components/LoginPanel';
import Notice from '@/app/components/Notice';
import OwnerBackLink from '@/app/components/OwnerBackLink';
import PrivateProfileNotice from '@/app/components/PrivateProfileNotice';
import { ApiError } from '@/app/lib/api';
import { useAuth, useIsSelf } from '@/app/lib/auth';
import { resetProperties, upgradeProperty } from '@/app/lib/player-info';
import { playerPagePath } from '@/app/lib/player-path';
import { applyPlayerWrite, playerPropertiesQuery } from '@/app/lib/queries';
import { PROPERTY_MAX_LEVEL, type PropertyDef } from '@/config/properties';

import ConfirmDialog, { type ConfirmRequest } from './ConfirmDialog';
import PropertyRow, { actionCost, type PropertyAction } from './PropertyRow';
import { LoginBanner, PointsBar, PropertyGroups, PropertyHero, WarmPage } from './PropertyShell';
import ResetDialog from './ResetDialog';

const FAILURE_KEY: Record<number, string> = {
  404: 'noRecord',
};

/** 同一条属性连点几下合成一次请求，等最后一次点击之后这么久再发 */
const MERGE_CLICKS_MS = 300;

type RowError = 'failed' | 'unknown';

function ResetNote({ zero, used, onOpen }: { zero: boolean; used: number; onOpen: () => void }) {
  const t = useTranslations('property.reset');
  const none = used === 0;
  return (
    <>
      <span>{zero ? t('zero') : t('prompt')}</span>
      {none ? (
        <div className="flex-none">
          <InfoPopover
            label={t('nothing')}
            trigger={t('button')}
            className="btn-danger pp-rst border-line bg-panel-soft text-faint hover:bg-panel-soft active:bg-panel-soft"
            compact
          >
            {t('nothing')}
          </InfoPopover>
        </div>
      ) : (
        <button type="button" onClick={onOpen} className="btn-danger pp-rst">
          {t('button')}
        </button>
      )}
    </>
  );
}

export default function PropertyPage() {
  const t = useTranslations('property');
  const { steamId } = useParams<{ steamId: string }>();
  const isSelf = useIsSelf(steamId);
  const auth = useAuth();

  const queryClient = useQueryClient();
  const query = useQuery(playerPropertiesQuery(steamId));
  const info = query.data ?? null;

  // 属性名 → 点下去还没被服务器确认的目标等级，界面先按它画
  const [targets, setTargets] = useState<Record<string, number>>({});
  const targetsRef = useRef(targets);
  const timersRef = useRef<Record<string, ReturnType<typeof setTimeout>>>({});
  // 加点与重置排同一条队，同一页不会同时飞两个请求
  const queueRef = useRef<Promise<void>>(Promise.resolve());
  const [rowErrors, setRowErrors] = useState<Record<string, RowError>>({});
  const [resetting, setResetting] = useState(false);
  const [resetFailed, setResetFailed] = useState(false);
  const [resetOpen, setResetOpen] = useState(false);
  const [confirm, setConfirm] = useState<ConfirmRequest | null>(null);

  const setTarget = useCallback((name: string, level: number | null) => {
    const next = { ...targetsRef.current };
    if (level === null) {
      delete next[name];
    } else {
      next[name] = level;
    }
    targetsRef.current = next;
    setTargets(next);
  }, []);

  const setRowError = useCallback((name: string, error: RowError | null) => {
    setRowErrors((current) => {
      const next = { ...current };
      if (error === null) {
        delete next[name];
      } else {
        next[name] = error;
      }
      return next;
    });
  }, []);

  const enqueue = useCallback((task: () => Promise<void>) => {
    queueRef.current = queueRef.current.then(task);
  }, []);

  const queryKey = useMemo(() => playerPropertiesQuery(steamId).queryKey, [steamId]);

  /** 请求没成功时重新读一次，拿回服务器上的真实数值；连读都失败返回 null */
  const resync = useCallback(async () => {
    try {
      return await queryClient.fetchQuery({ ...playerPropertiesQuery(steamId), staleTime: 0 });
    } catch {
      return null;
    }
  }, [queryClient, steamId]);

  const flush = useCallback(
    (name: string) => {
      delete timersRef.current[name];
      enqueue(async () => {
        const target = targetsRef.current[name];
        if (target === undefined) {
          return;
        }
        try {
          const next = await upgradeProperty(steamId, name, target);
          void applyPlayerWrite(queryClient, steamId, queryKey, next);
          // 等待期间又点了几下的话，界面继续按新目标画，由下一个请求收尾
          if (targetsRef.current[name] === target) {
            setTarget(name, null);
          }
        } catch {
          const fresh = await resync();
          const applied = fresh?.properties?.find((item) => item.name === name)?.level === target;
          setTarget(name, null);
          if (fresh === null) {
            setRowError(name, 'unknown');
          } else if (!applied) {
            setRowError(name, 'failed');
          }
        }
      });
    },
    [enqueue, queryClient, queryKey, resync, setRowError, setTarget, steamId],
  );

  const requestLevel = useCallback(
    (name: string, level: number) => {
      setRowError(name, null);
      setTarget(name, level);
      clearTimeout(timersRef.current[name]);
      timersRef.current[name] = setTimeout(() => flush(name), MERGE_CLICKS_MS);
    },
    [flush, setRowError, setTarget],
  );

  const flushAll = useCallback(() => {
    for (const name of Object.keys(timersRef.current)) {
      clearTimeout(timersRef.current[name]);
      flush(name);
    }
  }, [flush]);

  // 离开页面时把还没发出去的加点发掉，不让玩家以为加上了
  useEffect(() => flushAll, [flushAll]);

  const serverLevel = (name: string) =>
    info?.properties?.find((item) => item.name === name)?.level ?? 0;
  const levelOf = (name: string) => (info ? (targets[name] ?? serverLevel(name)) : null);
  const stagedPoints = Object.entries(targets).reduce(
    (sum, [name, level]) => sum + Math.max(0, level - serverLevel(name)),
    0,
  );
  const usable = info ? info.useableLevel - stagedPoints : null;
  const totalLevel = info?.totalLevel ?? null;
  const used = info ? (isSelf ? info.totalLevel - (usable ?? 0) : (info.usedLevel ?? 0)) : null;

  const handleAction = (def: PropertyDef, action: PropertyAction) => {
    const level = levelOf(def.name);
    if (level === null || usable === null) {
      return;
    }
    const cost = actionCost(def, action, level);
    if (cost > usable || cost <= 0) {
      return;
    }
    if (cost > 1) {
      setConfirm({ def, action, cost, level });
      return;
    }
    requestLevel(def.name, Math.min(PROPERTY_MAX_LEVEL, level + def.levelPerStep));
  };

  const handleConfirm = (request: ConfirmRequest) => {
    setConfirm(null);
    const target =
      request.action === 'plus'
        ? Math.min(PROPERTY_MAX_LEVEL, request.level + request.def.levelPerStep)
        : PROPERTY_MAX_LEVEL;
    requestLevel(request.def.name, target);
  };

  const handleReset = (useMemberPoint: boolean, useVoucher = false) => {
    setResetOpen(false);
    flushAll();
    enqueue(async () => {
      setResetting(true);
      setResetFailed(false);
      try {
        const next = await resetProperties(steamId, useMemberPoint, useVoucher);
        void applyPlayerWrite(queryClient, steamId, queryKey, next);
        targetsRef.current = {};
        setTargets({});
        setRowErrors({});
      } catch {
        setResetFailed(true);
        await resync();
      } finally {
        setResetting(false);
      }
    });
  };

  if (query.isError) {
    const status = query.error instanceof ApiError ? query.error.status : 0;
    let content: React.ReactNode;
    if (status === 401) {
      content = <LoginPanel />;
    } else if (status === 403) {
      content = <PrivateProfileNotice />;
    } else {
      const key = FAILURE_KEY[status] ?? 'failed';
      content = (
        <Notice title={t(`${key}.title`)}>
          <p className="text-content">{t(`${key}.description`)}</p>
        </Notice>
      );
    }
    return (
      <WarmPage>
        <div className="warm-inner py-8">{content}</div>
      </WarmPage>
    );
  }

  const mode = isSelf ? 'edit' : 'view';
  const note = isSelf ? (
    <ResetNote
      zero={usable === 0}
      used={info ? (used ?? 0) : 0}
      onOpen={() => info && setResetOpen(true)}
    />
  ) : null;

  return (
    <WarmPage busy={!info}>
      {info ? null : (
        <p role="status" className="sr-only">
          {t('loading')}
        </p>
      )}
      <PropertyHero
        profileHref={playerPagePath(steamId)}
        seasonLevel={info?.seasonLevel ?? null}
        memberLevel={info?.memberLevel ?? null}
        above={isSelf ? null : <OwnerBackLink steamId={steamId} />}
      />
      <PointsBar
        number={isSelf ? usable : used}
        total={totalLevel}
        used={used}
        label={t(isSelf ? 'points.usableLabel' : 'points.usedLabel')}
        note={
          isSelf ? (
            <div className={`pp-pbar-note ${usable === 0 ? 'is-zero' : ''}`}>{note}</div>
          ) : null
        }
      />
      <div className="warm-inner pp-body">
        {auth.status === 'unauthenticated' ? <LoginBanner /> : null}
        {isSelf ? <div className="pp-mnote">{note}</div> : null}
        {resetFailed ? (
          <p
            role="alert"
            className="card-container card-pad-sm border-danger/40 text-sm text-danger"
          >
            {t('error.reset')}
          </p>
        ) : null}
        <PropertyGroups
          renderRow={(def) => (
            <PropertyRow
              key={def.name}
              def={def}
              level={levelOf(def.name)}
              usable={usable}
              mode={mode}
              locked={resetting}
              error={rowErrors[def.name]}
              onAction={handleAction}
            />
          )}
        />
      </div>

      {isSelf ? (
        <>
          <ConfirmDialog
            request={confirm}
            onClose={() => setConfirm(null)}
            onConfirm={handleConfirm}
          />
          {info ? (
            <ResetDialog
              open={resetOpen}
              busy={resetting}
              useableSeasonPoint={info.useableSeasonPoint ?? 0}
              useableMemberPoint={info.useableMemberPoint ?? 0}
              resetVoucher={info.resetVoucher ?? 0}
              onClose={() => setResetOpen(false)}
              onConfirm={handleReset}
            />
          ) : null}
        </>
      ) : null}
    </WarmPage>
  );
}
