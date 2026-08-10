import type { ApplicationResult, UiContent } from '../../types/application';

interface ResultPageProps {
  result: ApplicationResult;
  copy: UiContent['result'];
  onReadAgain: () => void;
}

export function ResultPage({ result, copy, onReadAgain }: ResultPageProps) {
  const passed = result.passed;
  const failed = result.status === 'quiz_failed' || result.status === 'rcon_failed';

  return (
    <section className={`result-card ${failed ? 'failed' : 'passed'}`}>
      <div className="result-symbol" aria-hidden="true">
        {passed ? '✓' : '×'}
      </div>
      <p className="eyebrow">{copy.eyebrow}</p>
      <h1>{getResultTitle(result.status, passed, copy)}</h1>
      <p className="result-lead">
        {getResultDescription(result.status, passed, copy)}
      </p>

      <div className="score-display">
        <strong>{result.score}</strong>
        <span>/ 100</span>
      </div>

      <dl className="result-details">
        <div>
          <dt>{copy.minecraftLabel}</dt>
          <dd>{result.minecraftId}</dd>
        </div>
        <div>
          <dt>{copy.qqLabel}</dt>
          <dd>{result.qqNumber}</dd>
        </div>
        <div className="result-status-cell">
          <dt>{copy.statusLabel}</dt>
          <dd className={`result-status-value ${result.status}`}>
            {getStatusText(result.status, copy)}
          </dd>
        </div>
      </dl>

      {!passed || result.status === 'rcon_failed' ? (
        <button
          className="primary-button"
          type="button"
          onClick={onReadAgain}
        >
          {copy.retryButton}
          <span aria-hidden="true">↻</span>
        </button>
      ) : null}
    </section>
  );
}

function getResultTitle(
  status: ApplicationResult['status'],
  passed: boolean,
  copy: UiContent['result'],
) {
  if (status === 'whitelisted') {
    return '白名单已通过';
  }

  return passed ? copy.passedTitle : copy.failedTitle;
}

function getResultDescription(
  status: ApplicationResult['status'],
  passed: boolean,
  copy: UiContent['result'],
) {
  if (status === 'whitelisted') {
    return '白名单已成功执行，欢迎进服游玩！';
  }

  if (status === 'rcon_failed') {
    return '自动白名单执行未成功，请等待管理员处理。';
  }

  return passed ? copy.passedDescription : copy.failedDescription;
}

function getStatusText(
  status: ApplicationResult['status'],
  copy: UiContent['result'],
) {
  if (status === 'quiz_failed') {
    return copy.failedStatus;
  }

  if (status === 'whitelisted') {
    return '已加入白名单';
  }

  if (status === 'rcon_failed') {
    return '白名单执行失败，请等待管理员处理';
  }

  return copy.pendingStatus;
}
