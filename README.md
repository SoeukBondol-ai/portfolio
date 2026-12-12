# Soeuk Bondol — Portfolio

Personal portfolio of Soeuk Bondol, Data Scientist based in Phnom Penh, Cambodia.

Built with Astro and Tailwind CSS. Deployed via GitHub Pages.

---

## Stack

- [Astro](https://astro.build) — static site framework
- [Tailwind CSS](https://tailwindcss.com) — utility-first styling
- [three.js](https://threejs.org) — the hero's 3D agent core, loaded after first paint
- Inter, JetBrains Mono — typography (self-hosted via Fontsource)

## Project Structure

```
/
├── public/
│   ├── 404.html            # redirects wrong URLs to the home page
│   ├── CNAME               # custom domain: soeukbondol.cv
│   └── favicon.svg
├── src/
│   ├── components/
│   │   ├── Nav.astro
│   │   ├── Hero.astro
│   │   ├── AgentCore.astro  # hero canvas box + CSS orb fallback
│   │   ├── AgentRun.astro   # animated agent trace (example KhmerDoc-Ai run)
│   │   ├── Work.astro
│   │   ├── About.astro
│   │   ├── Contact.astro
│   │   └── Footer.astro
│   ├── data/
│   │   └── site.ts          # all page content: profile, projects, capabilities
│   ├── layouts/
│   │   └── Base.astro
│   ├── pages/
│   │   ├── index.astro
│   │   └── khmer.astro      # Khmer digit recognition live demo
│   ├── scripts/
│   │   ├── agent-core.ts          # three.js "agent core" scene, lazy-loaded
│   │   └── agent-core-shaders.ts  # GLSL for the core blob and glow points
│   └── styles/
│       └── global.css
├── .github/
│   └── workflows/
│       └── deploy.yml
├── astro.config.mjs
├── tailwind.config.mjs
└── package.json
```

## Commands

| Command           | Action                             |
| :---------------- | :--------------------------------- |
| `npm install`     | Install dependencies               |
| `npm run dev`     | Start dev server at localhost:4321 |
| `npm run build`   | Build production site to ./dist/   |
| `npm run preview` | Preview production build locally   |

## Contact

- Gmail: soeukbondolcc@gmail.com
- GitHub: [github.com/SoeukBondol-ai](https://github.com/SoeukBondol-ai)