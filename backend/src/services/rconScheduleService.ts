import { RconScheduleStatus } from '../generated/prisma/enums.js';
import { prisma } from '../lib/prisma.js';
import {
  executeRconCommand,
  getSafeRconErrorMessage,
} from './rconService.js';

const dayMs = 24 * 60 * 60 * 1_000;
const lateRunLimitMs = 60_000;
const interruptedRunLimitMs = 5 * 60_000;

export async function runDueRconSchedules(signal?: AbortSignal) {
  const now = new Date();
  await prisma.rconSchedule.updateMany({
    where: {
      lastStatus: RconScheduleStatus.RUNNING,
      lastRunAt: { lte: new Date(now.getTime() - interruptedRunLimitMs) },
    },
    data: {
      lastStatus: RconScheduleStatus.UNKNOWN,
      lastMessage: '执行中断，未能确认命令结果。',
    },
  });

  const schedules = await prisma.rconSchedule.findMany({
    where: {
      nextRunAt: { lte: now },
      OR: [
        { lastStatus: null },
        { lastStatus: { not: RconScheduleStatus.RUNNING } },
      ],
    },
    orderBy: { nextRunAt: 'asc' },
    take: 20,
  });

  for (const schedule of schedules) {
    if (signal?.aborted) break;
    const plannedAt = schedule.nextRunAt;
    if (!plannedAt) continue;

    const startedAt = new Date();
    const elapsedMs = startedAt.getTime() - plannedAt.getTime();
    if (elapsedMs < 0) continue;
    const intervals = Math.floor(elapsedMs / dayMs);
    const latestRunAt = new Date(plannedAt.getTime() + intervals * dayMs);
    const dueAt = schedule.daily ? latestRunAt : plannedAt;
    const missed = startedAt.getTime() - dueAt.getTime() >= lateRunLimitMs;
    const nextRunAt = schedule.daily
      ? new Date(latestRunAt.getTime() + dayMs)
      : null;

    // Persist the claim before sending anything. A restart must not replay it.
    const claim = await prisma.rconSchedule.updateMany({
      where: { id: schedule.id, nextRunAt: plannedAt },
      data: {
        nextRunAt,
        lastRunAt: missed ? dueAt : startedAt,
        lastStatus: missed
          ? RconScheduleStatus.MISSED
          : RconScheduleStatus.RUNNING,
        lastMessage: missed ? '已超过计划时间 1 分钟，本次已跳过。' : null,
      },
    });
    if (claim.count === 0 || missed) continue;

    let lastStatus: RconScheduleStatus = RconScheduleStatus.SUCCEEDED;
    let lastMessage: string;
    try {
      const result = await executeRconCommand(schedule.command);
      lastMessage = result.response.slice(0, 8_000) || '服务器未返回文本';
    } catch (error) {
      lastStatus = RconScheduleStatus.FAILED;
      lastMessage = getSafeRconErrorMessage(error);
    }

    await prisma.rconSchedule.updateMany({
      where: {
        id: schedule.id,
        lastRunAt: startedAt,
        lastStatus: RconScheduleStatus.RUNNING,
      },
      data: { lastStatus, lastMessage },
    });
  }
}

export function startRconScheduleWorker() {
  const controller = new AbortController();
  let pending: Promise<void> | undefined;

  function tick() {
    pending ??= runDueRconSchedules(controller.signal)
      .catch((error: unknown) => console.error('RCON 定时任务处理失败', error))
      .finally(() => {
        pending = undefined;
      });
  }

  const timer = setInterval(tick, 1_000);
  timer.unref();
  tick();

  return async () => {
    clearInterval(timer);
    controller.abort();
    await pending;
  };
}
