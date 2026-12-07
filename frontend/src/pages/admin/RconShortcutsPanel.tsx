import { useEffect, useState, type FormEvent } from 'react';
import {
  deleteRconShortcut,
  getRconShortcuts,
  saveRconShortcut,
} from '../../api/admin';
import type { RconShortcut } from '../../types/admin';

const emptyDraft = { id: '', label: '', command: '' };

interface Props {
  disabled: boolean;
  onExecute: (command: string) => void;
}

export function RconShortcutsPanel({ disabled, onExecute }: Props) {
  const [shortcuts, setShortcuts] = useState<RconShortcut[] | null>(null);
  const [draft, setDraft] = useState<RconShortcut | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void loadShortcuts();
  }, []);

  async function loadShortcuts() {
    setError(null);
    try {
      setShortcuts(await getRconShortcuts());
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : '无法读取常用命令');
    }
  }

  async function saveShortcut(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!draft || busy || !draft.label.trim() || !draft.command.trim()) return;
    const { id, label, command } = draft;
    await updateShortcuts(async () => {
      await saveRconShortcut({ label, command }, id || undefined);
    });
  }

  async function updateShortcuts(update: () => Promise<void>) {
    setBusy(true);
    setError(null);
    try {
      await update();
      setDraft(null);
      await loadShortcuts();
    } catch (updateError) {
      setError(updateError instanceof Error ? updateError.message : '无法保存常用命令');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="rcon-shortcuts" aria-labelledby="rcon-shortcuts-heading">
      <header>
        <h3 id="rcon-shortcuts-heading">常用命令</h3>
        <button
          className="secondary-button"
          type="button"
          disabled={busy || Boolean(draft)}
          onClick={() => setDraft(emptyDraft)}
        >
          添加常用命令
        </button>
      </header>
      {error && <div className="admin-form-error" role="alert">{error}</div>}
      {shortcuts === null ? (
        error ? (
          <button className="secondary-button" type="button" onClick={() => void loadShortcuts()}>
            重新加载
          </button>
        ) : <p className="rcon-note">正在加载常用命令…</p>
      ) : shortcuts.length === 0 ? (
        <p className="rcon-note">添加常用命令后，可在这里一键执行。</p>
      ) : (
        <ul className="rcon-task-list rcon-shortcut-list">
          {shortcuts.map((shortcut) => (
            <li className="rcon-tool-row" key={shortcut.id}>
              <div className="rcon-tool-details">
                <strong>{shortcut.label}</strong>
                <code>{shortcut.command}</code>
              </div>
              <div className="rcon-tool-actions">
                <button
                  className="primary-button"
                  type="button"
                  disabled={disabled}
                  aria-label={`执行 ${shortcut.label}`}
                  onClick={() => onExecute(shortcut.command)}
                >
                  执行
                </button>
                <button
                  className="secondary-button"
                  type="button"
                  disabled={busy || Boolean(draft)}
                  aria-label={`编辑 ${shortcut.label}`}
                  onClick={() => setDraft(shortcut)}
                >
                  编辑
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
      {draft && (
        <form className="rcon-tool-form" onSubmit={saveShortcut}>
          <label className="content-field">
            <span>名称</span>
            <input
              required
              maxLength={40}
              value={draft.label}
              placeholder="例如 在线玩家"
              disabled={busy}
              onChange={(event) => setDraft({ ...draft, label: event.target.value })}
            />
          </label>
          <label className="content-field">
            <span>命令</span>
            <input
              className="code-input"
              required
              maxLength={300}
              value={draft.command}
              placeholder="list"
              disabled={busy}
              onChange={(event) => setDraft({ ...draft, command: event.target.value })}
            />
          </label>
          <div className="rcon-tool-actions">
            <button className="primary-button" type="submit" disabled={busy}>
              {busy ? '处理中…' : '保存'}
            </button>
            <button className="secondary-button" type="button" disabled={busy} onClick={() => setDraft(null)}>
              取消
            </button>
            {draft.id && (
              <button
                className="secondary-button"
                type="button"
                disabled={busy}
                onClick={() => void updateShortcuts(() => deleteRconShortcut(draft.id))}
              >
                删除常用命令
              </button>
            )}
          </div>
        </form>
      )}
    </section>
  );
}
