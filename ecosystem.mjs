// The other projects of the NativeShellCloud organization, as the Ecosystem page
// lists them: what does not change with the language. The words are under
// `ecosystem` in copy/<lang>.json, by the same keys.
//
// A project: [key, name, version, icon, code, links]
//   version   the latest release's; without a release, a key of the copy ('early',
//             'community') or ''
//   icon      a file in assets/, or ''
//   code      [bar title, text] for a panel, or null
//   links     [kind, address] or [kind, address, zhAddress] for bilingual sites;
//             the kind is a key of ecosystem.links in the copy
const org = 'https://github.com/NativeShellCloud';
const pages = 'https://nativeshellcloud.github.io';

export const GROUPS = [
  ['apps', [
    ['petal', 'Petal', '0.3.0', 'petal.png', null, [
      ['site', `${pages}/petal-site/`, `${pages}/petal-site/zh/`],
      ['download', `${org}/petal/releases/latest`],
      ['github', `${org}/petal`],
    ]],
    ['grepdash', 'GrepDash', '0.4.0', 'grepdash.png', null, [
      ['site', `${pages}/grepdash-site/`, `${pages}/grepdash-site/zh/`],
      ['docs', `${pages}/grepdash-site/docs/`, `${pages}/grepdash-site/docs/zh/`],
      ['download', `${org}/GrepDash/releases/latest`],
      ['github', `${org}/GrepDash`],
    ]],
  ]],
  ['libraries', [
    ['nsh-graph', 'nsh-graph', '0.8.0', '', ['Terminal', 'nsh add nsh-graph'], [
      ['demo', `${pages}/nsh-graph/`],
      ['docs', `${pages}/nsh-graph/docs/`],
      ['github', `${org}/nsh-graph`],
    ]],
    ['nsh-o11y', 'nsh-o11y', '0.5.0', '', ['Terminal', 'nsh add nsh-o11y'], [
      ['demo', `${pages}/nsh-o11y/`],
      ['docs', `${pages}/nsh-o11y/docs/`],
      ['github', `${org}/nsh-o11y`],
    ]],
    ['nsh-otel', 'nsh-otel', 'early', '', ['Terminal', `nsh add github:NativeShellCloud/nsh-otel
bun add @opentelemetry/api     # or npm / pnpm`], [
      ['github', `${org}/nsh-otel`],
    ]],
  ]],
  ['tools', [
    ['nsh-chaos', 'nsh-chaos', '', '', ['Terminal', `git clone https://github.com/NativeShellCloud/nsh-chaos
cargo install --path nsh-chaos/cli

cd my-app
nsh-chaos init              # writes nsh-chaos.toml: set routes and probes
nsh-chaos run               # 100 seeds, one nsh test process per core`], [
      ['site', `${pages}/nsh-chaos/`],
      ['docs', `${pages}/nsh-chaos/docs/`],
      ['github', `${org}/nsh-chaos`],
    ]],
    ['nsh-platform-rokid', 'nsh-platform-rokid', 'community', '', ['Terminal', `nsh add github:NativeShellCloud/nsh-platform-rokid

nsh package --target rokid --out dist    # writes an AIUI project
nsh run --target rokid                   # opens it in aix preview`], [
      ['github', `${org}/nsh-platform-rokid`],
    ]],
  ]],
];

export const PROJECTS = GROUPS.flatMap(([, list]) => list);
