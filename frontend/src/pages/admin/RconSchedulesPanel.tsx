import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import {
  createRconSchedule,
  deleteRconSchedule,
  getRconSchedules,
} from '../../api/admin';
import type { RconSchedule } from '../../types/admin';

const statusLabels = {
  RUNNING: '执行中',
  SUCCEEDED: '已收到响应',
  FAILED: '执行异常',
  MISSED: '已跳过',
  UNKNOWN: '结果未确认',
} satisfies Record<NonNullable<RconSchedule['lastStatus']>, string>;

const dateFormat = new Intl.DateTimeFormat('zh-CN', {
  dateStyle: 'short',
  timeStyle: 'medium',
});

export function RconSchedulesPanel({ canSchedule }: { canSchedule: boolean }) {
  const [schedules, setSchedules] = useState<RconSchedule[] | null>(null);
  const [command, setCommand] = useState('');
  const [dateTime, setDateTime] = useState('');
  const [daily, setDaily] = useState(false);
  const [busy, setBusy] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const requestId = useRef(0);

  const refresh = useCallback(async () => {
    const id = ++requestId.current;
    try {
      const result = await getRconSchedules();
      if (id !== requestId.current) return;
      setSchedules(result);
      setLoadError(null);
    } catch (error) {
      if (id !== requestId.current) return;
      setLoadError(error instanceof Error ? error.message : '无法读取定时任务');
    }
  }, []);

  useEffect(() => {
    void refresh();
    const timer = window.setInterval(() => {
      if (!document.hidden) void refresh();
    }, 5_000);
    return () => {
      window.clearInterval(timer);
      requestId.current += 1;
    };
  }, [refresh]);

  async function changeSchedules(change: () => Promise<unknown>) {
    setBusy(true);
    setActionError(null);
    try {
      await change();
      await refresh();
    } catch (error) {
      setActionError(error instanceof Error ? error.message : '定时任务操作失败');
    } finally {
      setBusy(false);
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canSchedule || busy || !command.trim()) return;
    const runAt = new Date(dateTime);
    if (!(runAt.getTime() > Date.now())) {
      setActionError('请选择未来的执行时间');
      return;
    }
    void changeSchedules(async () => {
      await createRconSchedule({ command, runAt: runAt.toISOString(), daily });
      setCommand('');
      setDateTime('');
      setDaily(false);
    });
  }

  return (
    <section className="content-panel rcon-schedules-panel">
      <header>
        <h2>定时执行</h2>
      </header>
      <p className="rcon-note">
        时间采用此设备时区（{dateFormat.resolvedOptions().timeZone}）。任务由 Craft Pass 后端执行，关闭网页后仍会运行。
      </p>
      {!canSchedule && (
        <p className="rcon-warning">在系统设置中启用 RCON 和自定义命令后即可添加任务。</p>
      )}
      {actionError && <div className="admin-form-error" role="alert">{actionError}</div>}
      <form className="rcon-schedule-form" onSubmit={handleSubmit}>
        <label className="content-field">
          <span>命令</span>
          <input
            className="code-input"
            required
            maxLength={300}
            placeholder="例如 stop"
            value={command}
            disabled={!canSchedule || busy}
            onChange={(event) => setCommand(event.target.value)}
          />
        </label>
        <label className="content-field">
          <span>首次执行时间</span>
          <input
            required
            type="datetime-local"
            value={dateTime}
            disabled={!canSchedule || busy}
            onChange={(event) => setDateTime(event.target.value)}
          />
        </label>
        <label className="content-field rcon-repeat-field">
          <span>重复方式</span>
          <select
            value={daily ? 'daily' : 'once'}
            disabled={!canSchedule || busy}
            onChange={(event) => setDaily(event.target.value === 'daily')}
          >
            <option value="once">仅执行一次</option>
            <option value="daily">每 24 小时</option>
          </select>
        </label>
        <button
          className="primary-button"
          type="submit"
          disabled={!canSchedule || busy || !command.trim() || !dateTime}
        >
          添加任务
        </button>
      </form>
      {loadError && <div className="admin-form-error" role="alert">{loadError}</div>}
      {schedules === null ? (
        !loadError && <p className="rcon-note">正在加载定时任务…</p>
      ) : schedules.length === 0 ? (
        <p className="rcon-note">暂无定时任务。</p>
      ) : (
        <ul className="rcon-task-list">
          {schedules.map((schedule) => (
            <li className="rcon-tool-row" key={schedule.id}>
              <div className="rcon-tool-details">
                <strong><code>{schedule.command}</code></strong>
                <span>
                  {schedule.daily ? '每 24 小时' : '单次'}
                  {schedule.nextRunAt && ` · 下次 ${dateFormat.format(new Date(schedule.nextRunAt))}`}
                </span>
                {schedule.lastStatus && schedule.lastRunAt && (
                  <span>{statusLabels[schedule.lastStatus]} · {dateFormat.format(new Date(schedule.lastRunAt))}</span>
                )}
                {schedule.lastMessage && <pre>{schedule.lastMessage}</pre>}
              </div>
              <button
                className="secondary-button"
                type="button"
                disabled={busy || schedule.lastStatus === 'RUNNING'}
                aria-label={`${schedule.nextRunAt ? '取消' : '删除'}任务 ${schedule.command}`}
                onClick={() => void changeSchedules(() => deleteRconSchedule(schedule.id))}
              >
                {schedule.nextRunAt ? '取消任务' : '删除记录'}
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
