# Chatbot Admin Dashboard

A production-ready, accessible admin dashboard for managing a chatbot system. Built with React, Tailwind CSS, and modern web standards.

## Features

- 📊 **Dashboard** - Overview with stats cards and recent activity
- 📚 **Knowledge Base** - Table with sorting, filtering, search, and preview
- 📤 **Add Document** - Drag-and-drop file upload with validation
- ✍️ **Add Text** - Text editor with chunk preview
- 🤖 **System Instructions** - Editor with templates and version history
- ⚙️ **Bot Settings** - Configure tone, modalities, and model parameters
- 🎨 **Style Guide** - Component library and design tokens reference
- 🌗 **Dark Mode** - Full dark mode support with system preference detection
- ♿ **Accessible** - WCAG 2.1 compliant with keyboard navigation
- 📱 **Responsive** - Mobile-first design that works on all screen sizes

## Quick Start

### Install Dependencies

```bash
npm install
```

### Development Server

```bash
npm run dev
```

The app will be available at `http://localhost:3000`

### Build for Production

```bash
npm run build
```

### Preview Production Build

```bash
npm run preview
```

## Project Structure

```
src/
├── components/
│   ├── AppShell/
│   │   ├── Sidebar.jsx          # Navigation sidebar
│   │   └── Topbar.jsx           # Top navigation bar
│   └── UI/
│       ├── Button.jsx           # Button component
│       ├── Input.jsx            # Input component
│       ├── Modal.jsx            # Modal dialog
│       ├── Badge.jsx            # Badge and status indicators
│       ├── FormControls.jsx     # Toggle, Slider, Select, Tooltip
│       ├── Toast.jsx            # Toast notifications
│       ├── Skeleton.jsx         # Loading skeletons
│       └── EmptyState.jsx       # Empty state component
├── pages/
│   ├── DashboardPage.jsx
│   ├── KnowledgeBasePage.jsx
│   ├── AddDocumentPage.jsx
│   ├── AddTextPage.jsx
│   ├── SystemInstructionsPage.jsx
│   ├── BotSettingsPage.jsx
│   └── StyleGuidePage.jsx
├── context/
│   └── AppContext.jsx           # Global state management
├── hooks/
│   └── useHooks.js              # Custom React hooks
├── utils/
│   └── helpers.js               # Utility functions
├── data/
│   ├── sampleKB.json            # Sample knowledge base data
│   └── mockData.js              # Mock data for development
├── App.jsx                      # Main app component
├── main.jsx                     # Entry point
└── index.css                    # Global styles
```

## Design System

### Colors

- **Primary**: #0B5FFF
- **Accent**: #10B981
- **Success**: #16A34A
- **Warning**: #F59E0B
- **Danger**: #EF4444

### Typography

- **Font**: Inter (Google Fonts)
- **Sizes**: H1 (32px), H2 (24px), H3 (18px), Body (14px), Caption (12px)

### Spacing

8-point grid system: 4px, 8px, 12px, 16px, 24px, 32px, 48px, 64px

### Border Radius

- sm: 6px
- default: 12px
- lg: 16px

## Keyboard Shortcuts

- `g d` - Go to Dashboard
- `g k` - Go to Knowledge Base
- `/` - Focus search (where available)
- `Esc` - Close modals
- `Tab` - Navigate between elements

## Browser Support

- Chrome/Edge (latest 2 versions)
- Firefox (latest 2 versions)
- Safari (latest 2 versions)

## Accessibility Features

- Semantic HTML
- ARIA labels and roles
- Keyboard navigation
- Focus management
- Color contrast compliance (WCAG 2.1 AA)
- Reduced motion support
- Screen reader friendly

## State Management

The app uses React Context for global state:

- Theme (light/dark)
- Sidebar collapsed state
- Toast notifications
- Modal management

All state is persisted in localStorage where appropriate.

## Local Storage Keys

- `ui.theme` - Current theme (light/dark)
- `ui.sidebarCollapsed` - Sidebar collapsed state

## Sample Data

The app includes sample data in `/src/data/`:

- `sampleKB.json` - 8 sample knowledge base documents
- `mockData.js` - Dashboard stats, activity, and templates

## Production Considerations

This is a frontend-only implementation with dummy data. For production:

1. Connect to real backend API endpoints
2. Implement authentication and authorization
3. Add proper error handling and retry logic
4. Set up analytics and monitoring
5. Implement proper file upload to cloud storage
6. Add real-time updates via WebSocket
7. Implement proper search with backend indexing

## License

MIT

## Credits

Built with:
- React 18
- Tailwind CSS 3
- React Router 6
- Lucide Icons (via lucide-react)
- Inter font (Google Fonts)
