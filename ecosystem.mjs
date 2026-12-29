// The other projects of the NativeShellCloud organization, as the Ecosystem page
// lists them: what does not change with the language. The words are under
// `ecosystem` in copy/<lang>.json, by the same keys.
//
// A project: [key, name, version, icon, page, repository]
//   version      the latest release's; without a release, a key of the copy ('early',
//                'community') or ''
//   icon         a file in assets/, or ''
//   page         the project's own website, or '' when the repository is all it has
//   repository   its name in the organization
export const ORG = 'https://github.com/NativeShellCloud';
const pages = 'https://nativeshellcloud.github.io';

export const GROUPS = [
  ['apps', [
    ['petal', 'Petal', '0.3.0', 'petal.png', `${pages}/petal-site/`, 'petal'],
    ['grepdash', 'GrepDash', '0.4.0', 'grepdash.png', `${pages}/grepdash-site/`, 'GrepDash'],
  ]],
  ['libraries', [
    ['nsh-graph', 'nsh-graph', '0.8.0', '', `${pages}/nsh-graph/`, 'nsh-graph'],
    ['nsh-o11y', 'nsh-o11y', '0.5.0', '', `${pages}/nsh-o11y/`, 'nsh-o11y'],
    ['nsh-otel', 'nsh-otel', 'early', '', '', 'nsh-otel'],
  ]],
  ['tools', [
    ['nsh-chaos', 'nsh-chaos', '', '', `${pages}/nsh-chaos/`, 'nsh-chaos'],
    ['nsh-platform-rokid', 'nsh-platform-rokid', 'community', '', '', 'nsh-platform-rokid'],
  ]],
];

export const PROJECTS = GROUPS.flatMap(([, list]) => list);
