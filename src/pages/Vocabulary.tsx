import { useEffect, useMemo, useState } from 'react';
import type { Word } from '../types';
import { getWord, getFavorites, saveFavorite, deleteFavorite, getGroups, saveGroup } from '../db';
import type { FavoriteEx } from '../db';
import { meaningText } from '../lib/quiz';
import { speak } from '../lib/tts';

export default function Vocabulary() {
  const [items, setItems] = useState<{ fav: FavoriteEx; word: Word }[]>([]);
  const [groups, setGroups] = useState<{ id: string; name: string }[]>([]);
  const [filter, setFilter] = useState<'all' | 'wrong' | 'manual'>('all');
  const [groupId, setGroupId] = useState('all');
  const [query, setQuery] = useState('');
  const [allWords, setAllWords] = useState<Word[]>([]);
  const [newGroup, setNewGroup] = useState('');
  const [detail, setDetail] = useState<Word | null>(null);

  const load = async () => {
    const [favs, gs] = await Promise.all([getFavorites(), getGroups()]);
    const words = await Promise.all(favs.map((f) => getWord(f.wordId)));
    setItems(favs.map((f, i) => ({ fav: f, word: words[i]! })).filter((x) => x.word));
    setGroups(gs);
  };

  useEffect(() => { load(); }, []);

  const filtered = useMemo(() => {
    return items.filter(({ fav, word }) => {
      if (filter === 'wrong' && !fav.wrong) return false;
      if (filter === 'manual' && !fav.manual) return false;
      if (groupId !== 'all' && fav.groupId !== groupId) return false;
      if (query.trim()) {
        const q = query.trim().toLowerCase();
        if (!word.word.toLowerCase().includes(q) && !meaningText(word).includes(q)) return false;
      }
      return true;
    });
  }, [items, filter, groupId, query]);

  const addGroup = async () => {
    if (!newGroup.trim()) return;
    await saveGroup({ id: `g_${Date.now()}`, name: newGroup.trim(), createdAt: Date.now() });
    setNewGroup('');
    load();
  };

  const moveGroup = async (wordId: number, gid: string) => {
    const fav = items.find((x) => x.fav.wordId === wordId)?.fav;
    if (!fav) return;
    await saveFavorite({ ...fav, groupId: gid });
    load();
  };

  const remove = async (wordId: number) => {
    await deleteFavorite(wordId);
    setDetail(null);
    load();
  };

  return (
    <div>
      <h1 className="h1">生词本 ⭐</h1>
      <p className="sub">收藏难词，错题自动归集</p>

      <div className="card" style={{ padding: 12 }}>
        <input
          className="input"
          placeholder="🔍 搜索收藏的单词或释义"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </div>

      <div className="segmented">
        {([['all', '全部'], ['wrong', '错词'], ['manual', '手动收藏']] as const).map(([k, label]) => (
          <button key={k} className={filter === k ? 'active' : ''} onClick={() => setFilter(k)}>{label}</button>
        ))}
      </div>

      <div className="card" style={{ padding: 12 }}>
        <div style={{ display: 'flex', gap: 6, overflowX: 'auto', paddingBottom: 4 }}>
          <button className={`chip ${groupId === 'all' ? '' : ''}`} style={{ border: groupId === 'all' ? '2px solid var(--primary)' : '1px solid var(--border)', whiteSpace: 'nowrap' }} onClick={() => setGroupId('all')}>全部分组</button>
          {groups.map((g) => (
            <button key={g.id} className="chip" style={{ border: groupId === g.id ? '2px solid var(--primary)' : '1px solid var(--border)', whiteSpace: 'nowrap' }} onClick={() => setGroupId(g.id)}>{g.name}</button>
          ))}
        </div>
        <div className="row-between mt8">
          <input className="input" style={{ flex: 1 }} placeholder="新建分组名" value={newGroup} onChange={(e) => setNewGroup(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') addGroup(); }} />
          <button className="btn btn-ghost" style={{ marginLeft: 8 }} onClick={addGroup}>新建</button>
        </div>
      </div>

      <div className="card">
        {filtered.length === 0 ? (
          <div className="empty">
            <div className="big">⭐</div>
            <div>还没有符合条件的单词</div>
            <div className="muted mt8">背词时点「不认识」或刷题答错会自动收进这里</div>
          </div>
        ) : (
          filtered.map(({ fav, word }) => (
            <div className="list-item" key={word.id} onClick={() => setDetail(word)}>
              <div>
                <div className="list-title">{word.word} <span className="muted" style={{ fontWeight: 400 }}>{word.phonetic}</span></div>
                <div className="list-sub">{meaningText(word).slice(0, 40)}</div>
                <div className="mt8">
                  {fav.wrong && <span className="chip wrong">错词</span>}
                  {fav.manual && <span className="chip">收藏</span>}
                  <span className="chip">{groups.find((g) => g.id === fav.groupId)?.name ?? '默认'}</span>
                </div>
              </div>
              <button className="icon-btn" onClick={(e) => { e.stopPropagation(); speak(word.word); }}>🔊</button>
            </div>
          ))
        )}
      </div>

      {detail && (
        <div className="card" style={{ border: '2px solid var(--primary)' }}>
          <div className="row-between">
            <h2 style={{ margin: 0 }}>{detail.word}</h2>
            <button className="btn btn-ghost" onClick={() => setDetail(null)}>关闭</button>
          </div>
          <div className="word-phonetic">
            {detail.phonetic}
            <button className="icon-btn" style={{ marginLeft: 8, width: 32, height: 32 }} onClick={() => speak(detail.word)}>🔊</button>
          </div>
          {detail.senses.map((s, i) => <div className="word-sense" key={i}><span className="chip">{s.pos}</span> {s.meaning}</div>)}
          {detail.examples.map((ex, i) => (
            <div className="word-example" key={i}>{ex.en}<span className="zh">{ex.zh}</span></div>
          ))}
          <div className="mt16">
            <select className="input" value={items.find((x) => x.word.id === detail.id)?.fav.groupId ?? 'default'} onChange={(e) => moveGroup(detail.id, e.target.value)}>
              <option value="default">默认分组</option>
              {groups.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
            </select>
          </div>
          <button className="btn btn-danger-ghost btn-block mt8" onClick={() => remove(detail.id)}>从生词本移除</button>
        </div>
      )}
    </div>
  );
}
