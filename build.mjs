import { mkdirSync, readFileSync, writeFileSync } from "node:fs"

const USER = "Emmyme"

const DIVE = 4.8,
  SWIM = 6,
  BACK = 13.8
const LAYOUTS = {
  wide: {
    file: "seal",
    W: 846,
    swimTime: 7.4,
    drop: 0,
    deep: 576,
    stars: 64,
    seal: [574, 92, 0.45],
    name: [42, 92, 54],
    role: [44, 130, 20],
    total: [44, 534],
    building: [44, 628],
    tools: [446, 628, 362],
  },
  phone: {
    file: "seal-phone",
    W: 420,
    swimTime: 6.4,
    drop: 42,
    deep: 621,
    stars: 34,
    seal: [206, 144, 0.4],
    name: [24, 64, 42],
    role: [25, 95, 18],
    total: [24, 576],
    building: [24, 673],
    tools: [24, 777, 372],
  },
}
const response = await fetch("https://api.github.com/graphql", {
  method: "POST",
  headers: { Authorization: `Bearer ${process.env.GITHUB_TOKEN}` },
  body: JSON.stringify({
    query: `{ user(login: "${USER}") { contributionsCollection { contributionCalendar { totalContributions weeks { contributionDays { contributionCount } } } } repositories(first: 100, ownerAffiliations: OWNER, isFork: false, privacy: PUBLIC) { nodes { languages(first: 30) { totalSize edges { size node { name } } } repositoryTopics(first: 20) { nodes { topic { name } } } } } } }`,
  }),
})
const { data, errors, message } = await response.json()
if (!data?.user) throw new Error(`GitHub answered ${response.status}: ${errors?.[0].message ?? message}`)
const calendar = data.user.contributionsCollection.contributionCalendar
const total = calendar.totalContributions.toLocaleString("en")
const sum = (list) => list.reduce((a, b) => a + b, 0)
const daysByWeek = calendar.weeks.map((week) => week.contributionDays.map((day) => day.contributionCount))
const days = daysByWeek.flat(),
  weeks = daysByWeek.map(sum)
const napping = !sum(days.slice(-4)) // today has barely started when this runs, so that's three quiet days
const LOOP = sum(days.slice(-7)) > (1.5 * sum(days)) / 52 ? 17 : 22 // more dives in a busy week
const MONTH = new Date().getUTCMonth()
const FALLS = ["snow", "snow", "", "petals", "petals", "", "", "", "", "leaves", "", "snow"][MONTH]
const SWELL = [1, 1, 1, 1, 1, 0.55, 0.55, 0.55, 1.4, 1.4, 1.4, 1][MONTH]

const count = (lists) => lists.flatMap((names) => [...new Set(names)]).reduce((n, name) => n.set(name, (n.get(name) ?? 0) + 1), new Map())
const repos = data.user.repositories.nodes
// Less than 5% of a repo is mostly templates and config, but a Dockerfile is always small
const languages = count(
  repos.map((repo) =>
    repo.languages.edges
      .filter(({ size, node }) => node.name === "Dockerfile" || size / repo.languages.totalSize >= 0.05)
      .map(({ node }) => node.name.replace("Dockerfile", "Docker")),
  ),
)
const isLanguage = new Set([...languages.keys()].map((name) => name.toLowerCase()))
const topics = [...count(repos.map((repo) => repo.repositoryTopics.nodes.map(({ topic }) => topic.name)))].filter(
  ([topic, n]) => n >= 2 && !isLanguage.has(topic),
)
// GitHub's own topic library knows which topics are technologies: those have a website and a logo
const frameworks = await Promise.all(
  topics.map(async ([topic, n]) => {
    const page = await fetch(`https://raw.githubusercontent.com/github/explore/main/topics/${topic}/index.md`)
    if (page.status === 404) return []
    if (!page.ok) throw new Error(`GitHub's topic library answered ${page.status} for ${topic}`)
    const about = Object.fromEntries(
      (await page.text())
        .split("---")[1]
        .split("\n")
        .map((line) => line.split(/:(.*)/, 2).map((part) => part.trim())),
    )
    return about.url && about.logo ? [[about.display_name.replace(/["'<>&]/g, ""), n]] : []
  }),
)
const tools = [...languages, ...frameworks.flat()]
  .filter(([, n]) => n >= 2)
  .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
  .map(([name]) => name)
const pillWidth = (tool) => tool.length * 8.3 + 20
function wrap(width) {
  const rows = [[]]
  let x = 0
  for (const tool of tools) {
    if (x + pillWidth(tool) > width) {
      rows.push([])
      x = 0
    }
    rows.at(-1).push(tool)
    x += pillWidth(tool) + 7
  }
  return rows
}
const file = (name) => readFileSync(new URL(`assets/${name}`, import.meta.url)).toString("base64")
const seal = `data:image/png;base64,${file("seal.png")}`

const BUILDING = [
  ["Nerla", "a workspace for teams"],
  ["Marevus", "for marine protected areas"],
]
const fonts = [
  ["Sora", "sora"],
  ["Plus Jakarta Sans", "jakarta"],
]
  .map(([name, woff]) => `@font-face{font-family:"${name}";src:url(data:font/woff2;base64,${file(`${woff}.woff2`)})}`)
  .join("")

const THEMES = {
  light: {
    sky: "#dcf2fd",
    ink: "#132a4e",
    soft: "#34547f",
    line: "#8fe0f5",
    fish: ["#a5e2f3", "#d9f6fb", "#7cc4ee"],
    pill: "#22528a",
    back: { band: "#4c97d6", body: "#69cdf1", streak: "#4fb9e8" },
    mid: { band: "#3d78b6", body: "#5ba6df", streak: "#4b95d1" },
    front: { band: "#2f659f", body: "#3b78b7" },
    deep: { band: "#224f86", body: "#2b5f9a" },
  },
  dark: {
    sky: "#111c3d",
    ink: "#f4f8ff",
    soft: "#b4d0ee",
    line: "#5a9bdc",
    fish: ["#6fb6e2", "#b8e6f5", "#4f92cf"],
    pill: "#1d3d72",
    back: { band: "#24508f", body: "#31659f", streak: "#2a5a96" },
    mid: { band: "#183a70", body: "#234d8b", streak: "#1d437e" },
    front: { band: "#102a57", body: "#173563" },
    deep: { band: "#0b1d42", body: "#10264f" },
  },
}
const swimY = (x) => 412 + 22 * Math.sin(x / 95)

let seed = 11
const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
// The school drifts past in two dives, so every fish knows both times the seal comes by
const DRIFT = LOOP * 2,
  SPAN = 936,
  busiestWeek = Math.max(...weeks)
const highest = (size) => 316 + size * 14,
  lowest = (size) => 508 - size * 14 // clear of the wave line and the text
const school = weeks
  .filter(Boolean)
  .sort((a, b) => b - a)
  .reduce((placed, n) => {
    const size = 0.4 + 0.85 * Math.sqrt(n / busiestWeek)
    let best
    for (let i = 0; i < 40; i++) {
      const x = random() * SPAN,
        y = highest(size) + random() * (lowest(size) - highest(size))
      const room = Math.min(
        ...placed.map((f) => {
          const dx = Math.abs(f.x - x)
          return Math.hypot(Math.min(dx, SPAN - dx) / 1.4, f.y - y) - (f.size + size) * 9
        }),
        200,
      )
      if (!best || room > best.room) best = { x, y, size, room }
    }
    return [...placed, best]
  }, [])
const fishAt = (fish, t) => ((((fish.x - (t / DRIFT) * SPAN) % SPAN) + SPAN) % SPAN) - 45
const PEEK = 0.6,
  GO = 1.3
function sealAt(t, { W, swimTime }) {
  const s = t - SWIM
  if (s < GO) return W + 102 - 94 * (1 - (1 - Math.min(s / PEEK, 1)) ** 2)
  return W + 8 - (W + 86) * ((s - GO) / (swimTime - GO)) ** 1.2
}
function escapes(fish, L) {
  if (napping) return []
  const times = Array.from({ length: L.swimTime * 20 }, (_, i) => SWIM + i / 20)
  return [0, 1].flatMap((dive) => {
    const ahead = (t) => sealAt(t, L) - fishAt(fish, t + dive * LOOP)
    const noticed = times.find(
      (t) => (sealAt(t, L) - 42 < L.W - 4 || fishAt(fish, t + dive * LOOP) > L.W + 6) && ahead(t) < 130 + fish.size * 14,
    )
    if (!noticed || ahead(noticed) < -50) return []
    const y = swimY(sealAt(times.find((t) => t >= noticed && ahead(t) < -24) ?? times.at(-1), L))
    const side = fish.y < y ? -1 : 1,
      water = side < 0 ? y - highest(fish.size) : lowest(fish.size) - y
    const away = (54 + fish.size * 8) * (1 - Math.abs(fish.y - y) / water)
    return away > 0 ? [{ at: noticed + dive * LOOP, y: side * away }] : []
  })
}
// "fish" from Phosphor Icons (MIT, https://phosphoricons.com), with the head filled in
const FISH =
  "M168,76a12,12,0,1,1-12-12A12,12,0,0,1,168,76Zm48.72,67.64c-19.37,34.9-55.44,53.76-107.24,56.1l-22,51.41A8,8,0,0,1,80.1,256l-.51,0a8,8,0,0,1-7.19-5.78L57.6,198.39,5.8,183.56a8,8,0,0,1-1-15.05l51.41-22c2.35-51.78,21.21-87.84,56.09-107.22,24.75-13.74,52.74-15.84,71.88-15.18,18.64.64,36,4.27,38.86,6a8,8,0,0,1,2.83,2.83c1.69,2.85,5.33,20.21,6,38.85C232.55,90.89,230.46,118.89,216.72,143.64Z"
const PETAL = "M0 6C-5.5 3-5.5-4-2-6.5L0-4.8L2-6.5C5.5-4 5.5 3 0 6Z"
const LEAF = "M-.8 11C-13 10-12.5-3 0-12C12.5-3 13 10 .8 11V15.2A.8 .8 0 0 1-.8 15.2Z"
const CLOUD = "M24 62A21 21 0 0 1 22 20A31 31 0 0 1 78 13A25 25 0 0 1 119 25A19 19 0 0 1 122 62Z"
const spark = (x, y, r) =>
  `M${x} ${y - r}Q${x + r * 0.16} ${y - r * 0.16} ${x + r} ${y}Q${x + r * 0.16} ${y + r * 0.16} ${x} ${y + r}Q${x - r * 0.16} ${y + r * 0.16} ${x - r} ${y}Q${x - r * 0.16} ${y - r * 0.16} ${x} ${y - r}Z`

function wave({ W, H }, y, height, length, phase) {
  const turn = (x) => (x / length) * 2 * Math.PI
  const top = (x) => y - height * ((Math.exp(Math.sin(2 * turn(x) + phase)) - 1.27) / 1.1) * (1 + 0.38 * Math.sin(turn(x) + phase))
  const low = (x) => top(x) + 9 + 9 * (1 + Math.sin(2 * turn(x) + phase - 1.1))
  const line = (at, from = 0, to = W + length) => {
    let d = ""
    for (let x = from; x <= to; x += 6) d += `${x === from ? "M" : "L"}${x} ${at(x).toFixed(1)}`
    return d
  }
  const body = (at) => `${line(at)}V${H + 40}H0Z`
  const swoosh = (from, width, drop, thick) => {
    const mid = (x) => low(from) + (low(x) - low(from)) * 0.6 + drop,
      points = Array.from({ length: 25 }, (_, i) => from + (i / 24) * width),
      bulge = (x) => thick * Math.sin(((x - from) / width) * Math.PI)
    return `M${points.map((x) => `${x.toFixed(1)} ${(mid(x) - bulge(x) / 2).toFixed(1)}`).join("L")}L${points
      .toReversed()
      .map((x) => `${x.toFixed(1)} ${(mid(x) + bulge(x) / 2).toFixed(1)}`)
      .join("L")}Z`
  }
  return { length, low, line, top, body, swoosh }
}

function render(theme, layout) {
  const rows = wrap(layout.tools[2]),
    L = { ...layout, H: layout.tools[1] + 20 + rows.length * 32 }
  const { W, H, drop, swimTime } = L
  const c = THEMES[theme],
    night = theme === "dark"
  const cover = Math.min(SWELL, 1)
  const back = wave(L, 202 + drop, 9 * SWELL, 520, 0.4),
    mid = wave(L, 224 + 10 * cover + drop, 10 * cover, 600, 2.6),
    front = wave(L, 272 + drop, 8 * SWELL, 560, 4.4),
    deep = wave(L, L.deep, 7, 640, 1.2)
  const layer = (name, w, tint, streaks, lights) => {
    const repeat = (inner) => [0, 1, 2].map((i) => `<g transform="translate(${i * w.length} 0)">${inner}</g>`).join("")
    return `<g class="heave ${name}-heave"><g class="${name}"><path d="${w.body(w.top)}" fill="${tint.band}"/><path d="${w.body(w.low)}" fill="${tint.body}"/><path d="${w.line((x) => w.low(x) + 1)}" fill="none" stroke="${c.line}" stroke-width="1.6" opacity=".55"/>${streaks ? repeat(`<path fill="${tint.streak}" d="${streaks.map((a) => w.swoosh(...a)).join("")}"/><path fill="${c.line}" opacity=".75" d="${lights.map((a) => w.swoosh(...a)).join("")}"/>`) : ""}</g></g>`
  }
  const fall = 230 + drop
  const tumble = (size, drawn) =>
    `<g transform="rotate(${(random() * 360).toFixed(0)}) scale(${size})"><g class="tumble" style="animation-delay:-${(random() * 7).toFixed(1)}s">${drawn}</g></g>`
  const falling = {
    snow: {
      sizes: [
        [2, 13],
        [2.8, 10],
        [3.8, 8],
      ],
      gap: 50,
      wind: 0,
      paint: `fill="${night ? "#7fb2e5" : "#fff"}"`,
      draw: (size) => `<circle r="${size}"/>`,
    },
    petals: {
      sizes: [
        [0.75, 21],
        [1, 17],
        [1.3, 14],
      ],
      gap: 105,
      wind: 120,
      paint: `fill="${night ? "#f0b7cb" : "#f8bfd2"}"`,
      draw: (size) => tumble(size, `<path d="${PETAL}"/>`),
    },
    leaves: {
      sizes: [
        [0.8, 23],
        [1, 19],
        [1.2, 16],
      ],
      gap: 330,
      wind: 140,
      paint: `fill="${night ? "#e8924a" : "#f0a155"}"`,
      draw: (size) => tumble(size, `<path d="${LEAF}"/>`),
    },
  }[FALLS]
  const starry = Array.from({ length: L.stars * 3 }, () => [random() * W, random() * (165 + drop), 1.6 + random() ** 2 * 4.4])
    .filter(([x, y]) => x > L.role[0] + L.role[2] * 19.8 || y < L.name[1] - L.name[2] || y > L.role[1] + 14)
    .reduce(
      (kept, star) =>
        kept.length < L.stars / (falling ? 2 : 1) && kept.every((k) => Math.hypot(k[0] - star[0], k[1] - star[1]) > 17)
          ? [...kept, star]
          : kept,
      [],
    )
  const sky = night
    ? `<g fill="#e6eeff">${starry.map(([x, y, q]) => `<path class="star" style="animation-duration:${(2.2 + random() * 3.2).toFixed(1)}s;animation-delay:-${(random() * 5).toFixed(1)}s" d="${spark(+x.toFixed(1), +y.toFixed(1), +q.toFixed(1))}"/>`).join("")}</g>`
    : ""
  const fish = school
    .map((f, i) => {
      const colour = c.fish[i % 3]
      const drawn = `<g class="wander" style="animation-duration:${(5 + random() * 4).toFixed(1)}s;animation-delay:-${(random() * 9).toFixed(1)}s"><g class="wag" style="animation-delay:-${random().toFixed(2)}s"><use transform="rotate(-45) scale(${(-0.155 * f.size).toFixed(3)} ${(0.155 * f.size).toFixed(3)}) translate(-128 -128)" fill="${colour}" href="#fish"/></g></g>`
      const fleeing = escapes(f, L).reduce(
        (inner, e) =>
          `<g class="flee" style="--y:${e.y.toFixed(0)}px;--turn:${e.y < 0 ? 16 : -16}deg;animation-delay:${e.at.toFixed(2)}s">${inner}</g>`,
        drawn,
      )
      return `<g class="drift" style="animation-delay:-${(((SPAN - f.x) / SPAN) * DRIFT).toFixed(2)}s"><g transform="translate(0 ${(f.y + drop).toFixed(1)})"${f.size < 0.62 ? ' opacity=".7"' : ""}>${fleeing}</g></g>`
    })
    .reverse()
    .join("")
  const swim = Array.from({ length: 31 }, (_, i) => {
    const t = SWIM + (i / 30) * swimTime,
      x = sealAt(t, L),
      slope = (22 / 95) * Math.cos(x / 95)
    return `${((t / LOOP) * 100).toFixed(2)}%{transform:translate(${(x - 43).toFixed(1)}px,${(swimY(x) - 40 + drop).toFixed(1)}px) rotate(${((Math.atan(slope) * 180) / Math.PI).toFixed(1)}deg)}`
  }).join("")
  // Everything that falls is drawn twice, one fall apart, so the loop has no seam
  const weather = falling?.sizes
    .map(([size, seconds]) => {
      const reach = Math.abs(falling.wind)
      const count = Math.round((W + 2 * reach) / falling.gap)
      const drops = Array.from({ length: count }, (_, i) => [
        ((i + random()) / count) * (W + 2 * reach) - reach,
        random() * fall,
        falling.draw(size),
      ])
      return `<g class="fall" style="animation-duration:${seconds}s" ${falling.paint}>${drops
        .flatMap(([x, y, drawn]) =>
          [
            [x, y],
            [x - falling.wind, y - fall],
          ].map(([dx, dy]) => `<g transform="translate(${dx.toFixed(0)} ${dy.toFixed(0)})">${drawn}</g>`),
        )
        .join("")}</g>`
    })
    .join("")
  const clouds = [
    [0.08, 14, 1],
    [0.44, L.role[1] + 12, 0.72],
    [0.76, 6, 0.85],
  ]
    .map(
      ([at, y, size]) =>
        `<g class="cloud" style="transform:translateX(${(at * (W + 150) - 150).toFixed(0)}px);animation-delay:-${(at * 110).toFixed(0)}s"><path transform="translate(0 ${y}) scale(${size})" d="${CLOUD}"/></g>`,
    )
    .join("")
  const clear = night
    ? `<g transform="translate(${W * 0.93} ${16 + drop * 2.2}) rotate(-18)"><path class="shoot" fill="#e6eeff" d="M0-1.8L95 0L0 1.8A1.8 1.8 0 0 1 0-1.8Z"/></g>`
    : `<g fill="#fff" opacity=".7">${clouds}</g>`
  const zs = [
    [0, 0, 15],
    [13, -16, 19],
    [29, -36, 24],
  ]
    .map(
      ([x, y, size], i) =>
        `<text class="z" x="${L.seal[0] + 190 * L.seal[2] + x}" y="${L.seal[1] + 60 * L.seal[2] + y}" style="font-size:${size}px;animation-delay:${i * 0.7}s">z</text>`,
    )
    .join("")
  const title = `<text x="${L.name[0]}" y="${L.name[1]}" class="name">Hi, I'm Emelie</text><text x="${L.role[0]}" y="${L.role[1]}" class="text">A software developer based in Sweden</text>`
  const p = (s) => `${((s / LOOP) * 100).toFixed(2)}%`
  const css = `${fonts}
.name{font:800 ${L.name[2]}px Sora,sans-serif;letter-spacing:-.035em;fill:${c.ink}}.text{font:600 ${L.role[2]}px "Plus Jakarta Sans",sans-serif;fill:${c.soft}}.halo{stroke:${c.sky};stroke-width:9px;stroke-linejoin:round}.small{font-size:17px}.white{fill:#fff}.pale{fill:${night ? "#b7d3f2" : "#d3ebfb"}}.head{font:800 19px Sora,sans-serif;letter-spacing:-.02em;fill:#fff}
.back{animation:back 34s linear infinite}.mid{animation:mid 27s linear infinite}.front{animation:front 21s linear infinite}.deep{animation:deep 44s linear infinite}
${[
  ["back", back],
  ["mid", mid],
  ["front", front],
  ["deep", deep],
]
  .map(([name, w]) => `@keyframes ${name}{from{transform:translateX(-${w.length}px)}}`)
  .join("")}
.heave{animation:heave 4.1s ease-in-out infinite alternate}.mid-heave{animation-duration:3.4s;animation-delay:-1.6s}.front-heave{animation-duration:5s;animation-delay:-3s}.deep-heave{animation-duration:6s}@keyframes heave{from{transform:translateY(-3px)}to{transform:translateY(3px)}}
.bob{animation:bob 3.4s ease-in-out infinite alternate;transform-origin:${L.seal[0] + 258 * L.seal[2]}px ${L.seal[1] + 240 * L.seal[2]}px}@keyframes bob{from{transform:translateY(-5px) rotate(-4deg)}to{transform:translateY(5px) rotate(1deg)}}
.dive{animation:dive ${LOOP}s infinite;transform-origin:${L.seal[0] + 258 * L.seal[2]}px ${L.seal[1] + 284 * L.seal[2]}px}@keyframes dive{0%,${p(DIVE)}{transform:none;animation-timing-function:ease-out}${p(DIVE + 0.35)}{transform:translateY(-16px) rotate(4deg);animation-timing-function:ease-in}${p(DIVE + 1.2)},${p(BACK)}{transform:translateY(215px) rotate(-24deg);animation-timing-function:ease-out}${p(BACK + 0.9)}{transform:translateY(-14px) rotate(3deg);animation-timing-function:ease-in-out}${p(BACK + 1.6)}{transform:translateY(5px)}${p(BACK + 2.3)},to{transform:none}}
.swim{animation:swim ${LOOP}s linear infinite}@keyframes swim{0%{transform:translate(${W + 60}px,${377 + drop}px)}${swim}to{transform:translate(-130px,${377 + drop}px)}}
.drift{animation:drift ${DRIFT}s linear infinite}@keyframes drift{from{transform:translateX(${SPAN - 45}px)}to{transform:translateX(-45px)}}
.wander{animation:wander 5s ease-in-out infinite alternate}@keyframes wander{from{transform:translate(-8px,-3px) rotate(2deg)}to{transform:translate(8px,3px) rotate(-2deg)}}
.wag{animation:wag .6s ease-in-out infinite alternate;transform-origin:-12px 0}@keyframes wag{from{transform:scaleX(1.03)}to{transform:scaleX(.89)}}
.flee{animation:flee ${DRIFT}s infinite,turn ${DRIFT}s ease-in-out infinite}@keyframes flee{0%{translate:0 0;animation-timing-function:cubic-bezier(.25,.6,.35,1)}2.7%,5%{translate:-24px var(--y);animation-timing-function:ease-in-out}32%,to{translate:0 0}}@keyframes turn{0%,3.4%,to{rotate:0deg}1%{rotate:var(--turn)}}
.blink{opacity:0;animation:blink 5.3s infinite}@keyframes blink{0%,94%{opacity:0}94.5%,97%{opacity:1}97.5%,to{opacity:0}}
.fall{animation:fall 10s linear infinite}@keyframes fall{from{transform:none}to{transform:translate(${falling?.wind ?? 0}px,${fall}px)}}
.tumble{animation:tumble 3.5s ease-in-out infinite alternate}@keyframes tumble{from{transform:translateX(-9px) rotate(-50deg) scaleX(.45)}to{transform:translateX(9px) rotate(75deg)}}
.cloud{animation:cloud 110s linear infinite}@keyframes cloud{from{transform:translateX(-150px)}to{transform:translateX(${W}px)}}
.shoot{opacity:0;animation:shoot 13s linear infinite}@keyframes shoot{0%,30%{opacity:0;transform:none}32%{opacity:1}35%{opacity:.9}37.5%,to{opacity:0;transform:translateX(-230px)}}
.z{font:600 15px "Plus Jakarta Sans",sans-serif;fill:${c.soft};animation:z 4.2s ease-in-out infinite both}@keyframes z{0%,to{opacity:0;transform:translateY(6px)}35%,65%{opacity:1;transform:none}}
.star{transform-box:fill-box;transform-origin:center;animation:star 3s ease-in-out infinite alternate}@keyframes star{0%,25%{transform:scale(.45);opacity:.35}80%,to{transform:scale(1.15);opacity:1}}
@media (prefers-reduced-motion:reduce){*{animation:none!important}.swim{display:none}${school.map((f, i) => `.drift:nth-child(${school.length - i}){transform:translateX(${(f.x - 45).toFixed(0)}px)}`).join("")}}`
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-labelledby="t"><title id="t">Emelie Berg, a software developer based in Sweden. ${total} contributions in the last year.</title><style>${css}</style><defs><clipPath id="card"><rect width="${W}" height="${H}" rx="18"/></clipPath><path id="fish" fill-rule="evenodd" d="${FISH}"/><g id="seal"><image href="${seal}" width="500" height="500"/></g></defs><g clip-path="url(#card)"><rect width="${W}" height="${H}" fill="${c.sky}"/>${sky}${weather ?? clear}
${layer(
  "back",
  back,
  c.back,
  [
    [60, 170, 14, 5],
    [330, 150, 16, 4],
  ],
  [
    [190, 120, 9, 3],
    [420, 80, 12, 2.5],
  ],
)}
<g class="${napping ? "" : "dive"}"><g class="bob"${napping ? ' style="animation-duration:5.5s"' : ""}><g transform="translate(${L.seal[0]} ${L.seal[1]}) scale(${L.seal[2]})"><use href="#seal"/><g class="${napping ? "" : "blink"}"><g fill="#fffaf4"><ellipse cx="57" cy="158" rx="15" ry="19"/><ellipse cx="126" cy="171" rx="15" ry="19"/></g><g fill="none" stroke="#1d1f22" stroke-width="4.5" stroke-linecap="round"><path d="M46 160q10 8 21 1M115 173q10 8 21 1"/></g></g></g></g></g>${napping ? zs : ""}
${layer(
  "mid",
  mid,
  c.mid,
  [
    [40, 200, 15, 5],
    [340, 220, 17, 5],
  ],
  [
    [230, 130, 12, 3],
    [500, 80, 14, 2.5],
  ],
)}
${layer("front", front, c.front)}
${layer("deep", deep, c.deep)}
<g>${fish}</g>${napping ? "" : `<g class="swim"><use href="#seal" transform="scale(.19)"/></g>`}
${falling ? `<g class="halo" aria-hidden="true">${title}</g>` : ""}${title}
<text x="${L.total[0]}" y="${L.total[1]}" class="text small white">${total} contributions in the last year</text>
<text x="${L.building[0]}" y="${L.building[1]}" class="head">What I'm building</text>${BUILDING.map(([name, what], i) => `<text x="${L.building[0]}" y="${L.building[1] + 30 + i * 27}" class="text small white">${name}<tspan class="pale">, ${what}</tspan></text>`).join("")}
<text x="${L.tools[0]}" y="${L.tools[1]}" class="head">What I build with</text>${rows
    .map((row, i) => {
      let x = L.tools[0]
      const y = L.tools[1] + 12 + i * 32
      return row
        .map((tool) => {
          const w = pillWidth(tool),
            pill = `<rect x="${x}" y="${y}" width="${w}" height="26" rx="13" fill="${c.pill}"/><text x="${x + w / 2}" y="${y + 18}" text-anchor="middle" class="text white" style="font-size:14.5px">${tool}</text>`
          x += w + 7
          return pill
        })
        .join("")
    })
    .join("")}</g></svg>`
}

mkdirSync("dist", { recursive: true })
for (const layout of Object.values(LAYOUTS))
  for (const theme of ["light", "dark"]) writeFileSync(`dist/${layout.file}-${theme}.svg`, render(theme, layout))
