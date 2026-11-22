import { useState } from 'react';
import type { Word } from '../types';
import { speak } from '../lib/tts';
import { meaningText } from '../lib/quiz';

interface Props {
  word: Word;
  onKnown?: (known: boolean) => void;
  showActions?: boolean;
}

export default function WordCard({ word, onKnown, showActions = true }: Props) {
  const [flipped, setFlipped] = useState(false);

  const flip = () => setFlipped((f) => !f);

  return (
    <>
      <div className="word-card" onClick={flip}>
        <div className="word-main">{word.word}</div>
        <div className="word-phonetic">
          {word.phonetic}
          <button
            className="icon-btn"
            style={{ marginLeft: 10, verticalAlign: 'middle', width: 34, height: 34 }}
            onClick={(e) => { e.stopPropagation(); speak(word.word); }}
            title="发音"
          >🔊</button>
        </div>

        {flipped ? (
          <>
            <div style={{ width: '100%' }}>
              {word.senses.map((s, i) => (
                <div className="word-sense" key={i}>
                  <span className="chip">{s.pos}</span> {s.meaning}
                </div>
              ))}
            </div>
            {word.examples.map((ex, i) => (
              <div className="word-example" key={i}>
                {ex.en}
                {ex.zh && <span className="zh">{ex.zh}</span>}
              </div>
            ))}
            <div className="tap-hint">点击卡片翻回正面</div>
          </>
        ) : (
          <>
            <div style={{ fontSize: 60, margin: '30px 0' }}>🎴</div>
            <div className="tap-hint">点击卡片查看释义与例句</div>
          </>
        )}
      </div>

      {showActions && flipped && (
        <div className="btn-row">
          <button className="btn btn-danger-ghost" onClick={() => onKnown?.(false)}>😵 不认识</button>
          <button className="btn btn-success" onClick={() => onKnown?.(true)}>😎 认识</button>
        </div>
      )}
    </>
  );
}

// 供刷题解析复用
export { meaningText };
