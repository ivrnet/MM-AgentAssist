import React, { useState, useEffect, useRef, useCallback } from 'react'
import './App.css'

// Parse URL parameters
function getUrlParams() {
  const params = new URLSearchParams(window.location.search)
  return {
    wsUrl: params.get('wsurl') || params.get('url') || 'wss://mediamaster-qa.us.ivrnet.com',
    socketId: params.get('socketid') || params.get('socket') || '',
    user: params.get('user') || params.get('username') || '',
    pass: params.get('pass') || params.get('password') || '',
    calledid: params.get('calledid') || params.get('caller') || params.get('phone') || '',
    agentId: params.get('agentid') || params.get('agent') || params.get('calledid') || '',
  }
}

function App() {
  const [connectionStatus, setConnectionStatus] = useState('disconnected')
  const [messages, setMessages] = useState([])
  const [error, setError] = useState(null)
  const [config, setConfig] = useState(null)
  const wsRef = useRef(null)
  const messagesEndRef = useRef(null)

  // Get config from URL on mount
  useEffect(() => {
    const params = getUrlParams()
    setConfig(params)
  }, [])

  // Auto-scroll to bottom
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  // WebSocket message handler
  const handleWebSocketMessage = useCallback((data) => {
    if (data.event === 'transcript') {
      const role = (data.role || 'caller').toUpperCase()
      const text = data.text || ''
      const isFinal = data.is_final !== false
      const timestamp = new Date().toISOString()

      setMessages(prev => {
        // For interim results, update the last message if it's the same role
        if (!isFinal) {
          const lastMsg = prev[prev.length - 1]
          if (lastMsg && !lastMsg.isFinal && lastMsg.role === role) {
            return [...prev.slice(0, -1), { ...lastMsg, text }]
          }
          return [...prev, { id: Date.now(), role, text, isFinal, timestamp }]
        }

        // For final results, mark last interim as final or add new
        const lastMsg = prev[prev.length - 1]
        if (lastMsg && !lastMsg.isFinal && lastMsg.role === role) {
          return [...prev.slice(0, -1), { ...lastMsg, text, isFinal: true }]
        }
        return [...prev, { id: Date.now(), role, text, isFinal, timestamp }]
      })
    }
  }, [])

  // Connect to WebSocket
  const connect = useCallback(async () => {
    if (!config) return

    const { wsUrl, socketId, user, pass, calledid } = config

    if (!socketId || !user || !pass || !calledid) {
      setError('Missing required parameters. URL must include: socketid, user, pass, calledid')
      return
    }

    setConnectionStatus('connecting')
    setError(null)

    try {
      const ws = new WebSocket(`${wsUrl}/ws/agent-assist/${socketId}/`)
      wsRef.current = ws

      ws.onopen = async () => {
        console.log('WebSocket connected')
        setConnectionStatus('authenticating')

        // Authenticate
        ws.send(JSON.stringify({
          action: 'auth',
          username: user,
          password: pass
        }))
      }

      ws.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data)
          console.log('WebSocket message:', data)

          if (data.status === 'authenticated') {
            setConnectionStatus('subscribing')
            // Subscribe to caller
            ws.send(JSON.stringify({
              action: 'subscribe',
              caller_id: calledid
            }))
          } else if (data.status === 'subscribed') {
            setConnectionStatus('connected')
          } else if (data.event === 'transcript') {
            handleWebSocketMessage(data)
          } else if (data.status === 'error') {
            setError(data.message || 'Unknown error')
            setConnectionStatus('error')
          }
        } catch (e) {
          console.error('Failed to parse WebSocket message:', e)
        }
      }

      ws.onerror = (event) => {
        console.error('WebSocket error:', event)
        setError('WebSocket connection error')
        setConnectionStatus('error')
      }

      ws.onclose = (event) => {
        console.log('WebSocket closed:', event.code, event.reason)
        setConnectionStatus('disconnected')
      }
    } catch (e) {
      setError(`Failed to connect: ${e.message}`)
      setConnectionStatus('error')
    }
  }, [config, handleWebSocketMessage])

  // Disconnect from WebSocket
  const disconnect = useCallback(() => {
    if (wsRef.current) {
      wsRef.current.close()
      wsRef.current = null
    }
    setConnectionStatus('disconnected')
  }, [])

  // Auto-connect when config is ready
  useEffect(() => {
    if (config && connectionStatus === 'disconnected') {
      connect()
    }
  }, [config, connectionStatus, connect])

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (wsRef.current) {
        wsRef.current.close()
      }
    }
  }, [])

  // Clear messages
  const clearMessages = () => {
    setMessages([])
  }

  // Reconnect
  const reconnect = () => {
    disconnect()
    setTimeout(() => connect(), 100)
  }

  if (!config) {
    return (
      <div className="loading">
        <div className="spinner"></div>
        <p>Loading...</p>
      </div>
    )
  }

  const { socketId, calledid, agentId } = config

  return (
    <div className="app">
      <header className="header">
        <h1>Agent Assist</h1>
        <div className="header-info">
          <span className="agent-id">Agent: {agentId || calledid}</span>
          <span className="caller-id">Caller: {calledid}</span>
        </div>
      </header>

      <div className="toolbar">
        <div className="toolbar-left">
          <div className={`status-indicator ${connectionStatus}`}>
            <span className="status-dot"></span>
            <span className="status-text">
              {connectionStatus === 'connected' ? 'Connected' :
               connectionStatus === 'connecting' ? 'Connecting...' :
               connectionStatus === 'authenticating' ? 'Authenticating...' :
               connectionStatus === 'subscribing' ? 'Subscribing...' :
               connectionStatus === 'error' ? 'Error' : 'Disconnected'}
            </span>
          </div>
          <span className="message-count">{messages.filter(m => m.isFinal).length} messages</span>
        </div>
        <div className="toolbar-right">
          <button
            className="btn btn-secondary"
            onClick={clearMessages}
            disabled={messages.length === 0}
          >
            Clear
          </button>
          <button
            className="btn btn-primary"
            onClick={connectionStatus === 'connected' ? disconnect : reconnect}
          >
            {connectionStatus === 'connected' ? 'Disconnect' : 'Reconnect'}
          </button>
        </div>
      </div>

      {error && (
        <div className="error-banner">
          <strong>Error:</strong> {error}
        </div>
      )}

      <div className="messages-container">
        {messages.length === 0 ? (
          <div className="empty-state">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
              <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path>
            </svg>
            <h3>No Transcripts Yet</h3>
            <p>Waiting for real-time transcripts from MediaMaster...</p>
          </div>
        ) : (
          <div className="messages-list">
            {messages.map((msg, index) => (
              <div
                key={msg.id || index}
                className={`message ${msg.role.toLowerCase()} ${msg.isFinal ? 'final' : 'interim'}`}
              >
                <div className="message-avatar">
                  {msg.role === 'CALLER' ? 'C' : 'A'}
                </div>
                <div className="message-bubble">
                  <div className="message-header">
                    <span className="message-role">{msg.role}</span>
                    {!msg.isFinal && <span className="typing-indicator">...</span>}
                  </div>
                  <div className="message-text">{msg.text}</div>
                  <div className="message-time">
                    {new Date(msg.timestamp).toLocaleTimeString()}
                  </div>
                </div>
              </div>
            ))}
            <div ref={messagesEndRef} />
          </div>
        )}
      </div>

      <div className="config-info">
        <details>
          <summary>Connection Details</summary>
          <table>
            <tbody>
              <tr>
                <td>Socket ID:</td>
                <td>{socketId}</td>
              </tr>
              <tr>
                <td>Caller ID:</td>
                <td>{calledid}</td>
              </tr>
              <tr>
                <td>Agent ID:</td>
                <td>{agentId}</td>
              </tr>
              <tr>
                <td>WebSocket URL:</td>
                <td>{config.wsUrl}</td>
              </tr>
            </tbody>
          </table>
        </details>
      </div>
    </div>
  )
}

export default App