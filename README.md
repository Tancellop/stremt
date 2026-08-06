# Stremt — Social Network UI

Modern social network layout with a clean emerald-themed interface, built with pure **HTML + CSS**. Simple page-to-page navigation via `<a href>` links — no JavaScript framework, no SPA router.

## Pages

| File                  | Description                                                  |
| --------------------- | ------------------------------------------------------------ |
| `login.html`          | Full-screen split login with brand promo + form              |
| `index.html`          | Home Feed — composer, posts, trending, who-to-orbit widgets  |
| `explore.html`        | Explore Sphere — tag filters + 3-column card grid            |
| `messenger.html`      | 3-pane chat: sidebar / chat list / conversation              |
| `profile.html`        | User profile with banner, stats, tabs, post grid             |
| `notifications.html`  | Notifications list with typed icons (like/follow/reply/share) |

## Architecture

```
stremt/
├── index.html              # Home Feed
├── login.html              # Sign-in
├── profile.html            # User profile
├── messenger.html          # Messages
├── explore.html            # Explore / Trends
├── notifications.html      # Notifications
│
├── assets/
│   ├── icons/              # eye.png, chart-network.png
│   └── images/             # young-man-gaming-with-vr-headset 1.png
│
├── css/
│   ├── variables.css       # Design tokens (colors, spacing, radii, shadows)
│   ├── reset.css           # Reset + full-height base
│   ├── main.css            # App shell: navbar + layout grid
│   ├── components/
│   │   ├── navbar.css      # (reserved — navbar styles live in main.css)
│   │   ├── sidebar.css     # Left navigation
│   │   ├── button.css      # Buttons, chips, orbit buttons
│   │   ├── card.css        # Generic card + media gradients + banner
│   │   └── post.css        # Post cards + composer
│   └── pages/
│       ├── login.css
│       ├── feed.css        # Home feed widgets (trending, suggestions)
│       ├── explore.css
│       ├── messenger.css
│       ├── profile.css
│       └── notifications.css
│
└── js/                     # (empty — kept for future use)
    ├── main.js
    ├── modules/
    └── pages/
```

## Design System

- **Primary color:** Emerald-600 `#059669`
- **Background:** `#F9FAFB`
- **Surface:** `#FFFFFF`
- **Font:** Inter (loaded from Google Fonts)
- **Border radius:** 8 / 12 / 16 / 9999px scale
- **All pages** fill the full viewport height (`min-height: 100vh`).

## Navigation

All pages link to each other through plain `<a href="./page.html">` anchors.
The shared left sidebar highlights the current page via the `is-active` class
on the corresponding `.sidebar__item`.

## How to run

Just open `login.html` (or `index.html`) in a browser. No build step, no
server required.
