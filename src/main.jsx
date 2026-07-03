import React, { useEffect, useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Bot, Brain, Database, MessageSquare, Send, Sparkles, UserRound } from 'lucide-react';
import './styles.css';

const API_BASE = import.meta.env.VITE_API_BASE || 'http://localhost:8080/api';
const USER_ID = 1;

function App() {
  const [sessionId] = useState(() => `web-${Date.now()}`);
  const [message, setMessage] = useState('');
  const [messages, setMessages] = useState([
    {
      role: 'assistant',
      content: '你好，我是你的个性化 Agent。你可以让我记住偏好、推荐内容、拆解任务，或者问我当前了解你的哪些信息。',
      skill: 'welcome',
    },
  ]);
  const [profile, setProfile] = useState(null);
  const [memories, setMemories] = useState([]);
  const [skills, setSkills] = useState([]);
  const [loading, setLoading] = useState(false);

  const preferenceText = useMemo(() => {
    if (!profile?.preferences?.length) return '暂无偏好';
    return profile.preferences.map((item) => `${item.preferenceKey}: ${item.preferenceValue}`).join('\n');
  }, [profile]);

  async function request(path, options) {
    const response = await fetch(`${API_BASE}${path}`, {
      headers: { 'Content-Type': 'application/json' },
      ...options,
    });
    if (!response.ok) {
      throw new Error(`请求失败: ${response.status}`);
    }
    return response.json();
  }

  async function refreshData() {
    const [profileData, memoryData, skillData] = await Promise.all([
      request(`/users/${USER_ID}/profile`),
      request(`/users/${USER_ID}/memories`),
      request('/skills'),
    ]);
    setProfile(profileData);
    setMemories(memoryData);
    setSkills(skillData);
  }

  useEffect(() => {
    refreshData().catch(() => {
      setMessages((current) => [
        ...current,
        {
          role: 'assistant',
          content: '后端服务暂时还没有连接上。启动 Docker Compose 或后端服务后，这里会自动显示用户画像和 Skills。',
          skill: 'system',
        },
      ]);
    });
  }, []);

  async function sendMessage(event) {
    event.preventDefault();
    const content = message.trim();
    if (!content || loading) return;

    setMessage('');
    setLoading(true);
    setMessages((current) => [...current, { role: 'user', content }]);

    try {
      const response = await request('/chat', {
        method: 'POST',
        body: JSON.stringify({ userId: USER_ID, sessionId, message: content }),
      });
      setMessages((current) => [
        ...current,
        {
          role: 'assistant',
          content: response.answer,
          skill: response.selectedSkill,
        },
      ]);
      await refreshData();
    } catch (error) {
      setMessages((current) => [
        ...current,
        {
          role: 'assistant',
          content: '这次请求没有成功。请确认后端、MySQL 和 Redis 都已经启动。',
          skill: 'error',
        },
      ]);
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-mark">
            <Bot size={24} />
          </div>
          <div>
            <h1>Personal Agent</h1>
            <p>多 Skill 个性化助手</p>
          </div>
        </div>

        <section className="panel">
          <div className="panel-title">
            <UserRound size={18} />
            <span>用户画像</span>
          </div>
          <div className="profile-block">
            <strong>{profile?.user?.nickname || 'Demo User'}</strong>
            <small>{profile?.user?.language || 'zh-CN'} · {profile?.user?.timezone || 'Asia/Shanghai'}</small>
          </div>
          <pre>{preferenceText}</pre>
        </section>

        <section className="panel">
          <div className="panel-title">
            <Brain size={18} />
            <span>长期记忆</span>
          </div>
          <div className="list">
            {memories.length === 0 && <small>暂无长期记忆</small>}
            {memories.map((memory) => (
              <div className="list-item" key={memory.id}>
                <span>{memory.memoryType}</span>
                <p>{memory.content}</p>
              </div>
            ))}
          </div>
        </section>
      </aside>

      <section className="workspace">
        <header className="topbar">
          <div>
            <span className="eyebrow"><Sparkles size={14} /> Agent Workspace</span>
            <h2>聊天与 Skill 路由</h2>
          </div>
          <div className="status-pill">
            <Database size={16} />
            MySQL + Redis + Spring AI
          </div>
        </header>

        <section className="chat-area">
          <div className="messages">
            {messages.map((item, index) => (
              <article className={`message ${item.role}`} key={`${item.role}-${index}`}>
                <div className="message-icon">
                  {item.role === 'assistant' ? <Bot size={18} /> : <UserRound size={18} />}
                </div>
                <div className="bubble">
                  {item.skill && <span className="skill-badge">{item.skill}</span>}
                  <p>{item.content}</p>
                </div>
              </article>
            ))}
            {loading && (
              <article className="message assistant">
                <div className="message-icon"><Bot size={18} /></div>
                <div className="bubble"><p>正在思考...</p></div>
              </article>
            )}
          </div>

          <form className="composer" onSubmit={sendMessage}>
            <MessageSquare size={20} />
            <input
              value={message}
              onChange={(event) => setMessage(event.target.value)}
              placeholder="例如：记住我以后喜欢简洁一点的回答"
            />
            <button type="submit" disabled={loading} aria-label="发送">
              <Send size={18} />
            </button>
          </form>
        </section>
      </section>

      <aside className="skills-bar">
        <div className="panel-title">
          <Sparkles size={18} />
          <span>Skills</span>
        </div>
        <div className="skill-grid">
          {skills.map((skill) => (
            <div className="skill-card" key={skill.skillCode}>
              <strong>{skill.skillName}</strong>
              <span>{skill.skillCode}</span>
              <p>{skill.description}</p>
            </div>
          ))}
        </div>
      </aside>
    </main>
  );
}

createRoot(document.getElementById('root')).render(<App />);

