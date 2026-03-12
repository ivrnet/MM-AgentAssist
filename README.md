# MM-AgentAssist

A lightweight, React-based real-time transcription viewer for MediaMaster Agent Assist. This open-source application connects directly to MediaMaster's WebSocket server to display live call transcripts.

![License](https://img.shields.io/badge/license-MIT-blue.svg)
![React](https://img.shields.io/badge/React-18.2-61dafb.svg)
![Vite](https://img.shields.io/badge/Vite-5.0-646cff.svg)

## Features

- **Real-time Transcripts**: Live speech-to-text transcription with interim and final results
- **Direct WebSocket Connection**: No backend required - connects directly to MediaMaster
- **Simple URL Configuration**: All parameters passed via URL query string
- **Responsive Design**: Works on desktop and mobile devices
- **Open Source**: MIT licensed - customize and deploy your own version

## Quick Start

### Prerequisites

- Node.js 18+ (or use the pre-built Docker image)
- A MediaMaster account with WebSocket credentials

### Installation

```bash
# Clone the repository
git clone https://github.com/your-org/mm-agentassist.git
cd mm-agentassist

# Install dependencies
npm install

# Start development server
npm run dev
```

### Production Build

```bash
# Build for production
npm run build

# Preview production build
npm run preview
```

## Usage

Open the application with the required URL parameters:

```
http://localhost:3000/?socketid=YOUR_SOCKET_ID&user=YOUR_USERNAME&pass=YOUR_PASSWORD&calledid=CALLER_ID
```

### URL Parameters

| Parameter | Required | Description |
|-----------|----------|-------------|
| `socketid` | Yes | Socket ID provided by MediaMaster admin |
| `user` | Yes | Username for authentication |
| `pass` | Yes | Password for authentication |
| `calledid` | Yes | Caller ID / Phone number to subscribe to |
| `wsurl` | No | WebSocket server URL (default: `wss://mediamaster-qa.us.ivrnet.com`) |
| `agentid` | No | Agent ID for display purposes (default: same as `calledid`) |

### Example URL

```
http://localhost:3000/?socketid=9694837&user=agent1&pass=secret123&calledid=15873244442
```

## Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                    Browser (React App)                      │
│  ┌─────────────────────────────────────────────────────┐    │
│  │  URL Params: socketid, user, pass, calledid        │    │
│  │                    │                                 │    │
│  │                    ▼                                 │    │
│  │         WebSocket Connection Manager                 │    │
│  │                    │                                 │    │
│  │                    ▼                                 │    │
│  │         ┌───────────────────┐                        │    │
│  │         │  1. Authenticate  │                        │    │
│  │         │  2. Subscribe     │                        │    │
│  │         │  3. Listen        │                        │    │
│  │         └───────────────────┘                        │    │
│  │                    │                                 │    │
│  │                    ▼                                 │    │
│  │         Real-time Transcript Display                 │    │
│  │         - Interim results (typing indicator)          │    │
│  │         - Final results                               │    │
│  └─────────────────────────────────────────────────────┘    │
└─────────────────────────────────────────────────────────────┘
                              │
                              │ WebSocket
                              ▼
┌─────────────────────────────────────────────────────────────┐
│                 MediaMaster WebSocket Server                │
│              wss://mediamaster-qa.us.ivrnet.com              │
└─────────────────────────────────────────────────────────────┘
```

## Customization

### Styling

Edit `src/App.css` to customize colors, fonts, and layout. Key CSS variables:

```css
/* Primary colors */
.header { background: #111; }
.btn-primary { background: #111; }

/* Status colors */
.connected { color: #10b981; }
.connecting { color: #f59e0b; }
.error { color: #ef4444; }
```

### WebSocket URL

Default WebSocket URL can be changed in `src/App.jsx`:

```javascript
// Default WebSocket URL
wsUrl: params.get('wsurl') || 'wss://your-custom-server.com'
```

## Deployment

### Static Hosting (Netlify, Vercel, GitHub Pages)

```bash
# Build for production
npm run build

# Deploy the 'dist' folder to your hosting provider
```

### Docker

```dockerfile
FROM node:18-alpine AS builder
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM nginx:alpine
COPY --from=builder /app/dist /usr/share/nginx/html
EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
```

```bash
# Build Docker image
docker build -t mm-agentassist .

# Run container
docker run -p 80:80 mm-agentassist
```

### Environment Variables for Production

For production deployments, you can embed default credentials:

```javascript
// In src/App.jsx, modify getUrlParams:
function getUrlParams() {
  const params = new URLSearchParams(window.location.search)
  return {
    wsUrl: params.get('wsurl') || import.meta.env.VITE_WS_URL || 'wss://mediamaster-qa.us.ivrnet.com',
    socketId: params.get('socketid') || import.meta.env.VITE_SOCKET_ID || '',
    user: params.get('user') || import.meta.env.VITE_USER || '',
    pass: params.get('pass') || import.meta.env.VITE_PASS || '',
    calledid: params.get('calledid') || '',
    agentId: params.get('agentid') || params.get('calledid') || '',
  }
}
```

Create `.env.production`:

```env
VITE_WS_URL=wss://your-production-server.com
VITE_SOCKET_ID=your_default_socket_id
VITE_USER=your_default_user
VITE_PASS=your_default_password
```

## Security Considerations

⚠️ **Important**: This application requires credentials to connect to MediaMaster.

1. **URL Parameters**: Credentials passed in URL are visible in browser history and server logs
2. **HTTPS**: Always use HTTPS in production to encrypt URL parameters
3. **Environment Variables**: For production, prefer environment variables over URL parameters
4. **Authentication**: Consider adding your own authentication layer before the app loads

## Transcript Message Format

MediaMaster sends transcripts in this format:

```json
{
  "event": "transcript",
  "role": "caller",  // or "agent"
  "text": "Hello, how can I help you?",
  "is_final": false  // true for final transcripts
}
```

## Troubleshooting

### Connection Failed

- Verify your WebSocket URL is correct
- Check that `socketid`, `user`, `pass`, and `calledid` are valid
- Ensure your network allows WebSocket connections (port 443 for WSS)

### No Transcripts Appearing

- Verify the caller ID is correct and the call is active
- Check browser console for WebSocket errors
- Ensure you're subscribed to the correct caller

### Authentication Failed

- Verify your username and password
- Contact MediaMaster admin if credentials are rejected

## Contributing

Contributions are welcome! Please read our contributing guidelines:

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

## License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## Support

- **Documentation**: [Wiki](https://github.com/ivrnet/mm-agentassist/wiki)
- **Issues**: [GitHub Issues](https://github.com/ivrnet/mm-agentassist/issues)
- **Discussions**: [GitHub Discussions](https://github.com/ivrnet/mm-agentassist/discussions)

## Acknowledgments

- Built with [React](https://react.dev/) and [Vite](https://vitejs.dev/)
- Designed for [MediaMaster](https://ivrnet.com/) Agent Assist integration

---

Developed by Ivrnet for Ivrnet's AI Project - Media Master

Project contributor - Prasad Vittaldev