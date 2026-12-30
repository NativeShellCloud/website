// The projects of the NativeShellCloud organization, as the map on the Ecosystem page
// shows them: what does not change with the language. The words are under `ecosystem`
// in copy/<lang>.json, by the same keys.
//
// An area:    [key, [category, ...]]
// A category: [key, [project, ...]]
// A project:  [key, name, version, icon, page, repository, zhPage?]
//   version      the latest release's; without a release, a key of the copy ('early',
//                'community') or ''
//   icon         the project's own, a file in assets/; or two letters when it has none
//   page         the project's own website, a page of this site, or '' when the
//                repository is all it has
//   repository   its name in the organization
//   zhPage       optional Chinese website URL for bilingual sibling sites
export const ORG = 'https://github.com/NativeShellCloud';
const pages = 'https://nativeshellcloud.github.io';

export const AREAS = [
  // the cloud an NSH app runs on
  ['cloud-for-nsh', [
    ['backend', [
      ['nshc', 'nshc', '', 'favicon.svg', 'docs/start/', 'nshc'],
    ]],
  ]],
  // what is built with NSH for people who run a cloud
  ['nsh-for-cloud', [
    ['apps', [
      ['petal', 'Petal', '0.3.0', 'petal.png', `${pages}/petal-site/`, 'petal', `${pages}/petal-site/zh/`],
      ['grepdash', 'GrepDash', '0.4.0', 'grepdash.png', `${pages}/grepdash-site/`, 'GrepDash', `${pages}/grepdash-site/zh/`],
    ]],
    ['libraries', [
      ['nsh-graph', 'nsh-graph', '0.8.0', 'nsh-graph.svg', `${pages}/nsh-graph/`, 'nsh-graph'],
      ['nsh-o11y', 'nsh-o11y', '0.5.0', 'nsh-o11y.svg', `${pages}/nsh-o11y/`, 'nsh-o11y'],
    ]],
  ]],
  // what helps to develop any NSH app
  ['app-tools', [
    ['telemetry', [['nsh-otel', 'nsh-otel', 'early', 'ot', '', 'nsh-otel']]],
    ['testing', [['nsh-chaos', 'nsh-chaos', '', 'nsh-chaos.svg', `${pages}/nsh-chaos/`, 'nsh-chaos']]],
    ['devices', [['nsh-platform-rokid', 'nsh-platform-rokid', 'community', 'ro', '', 'nsh-platform-rokid']]],
  ]],
];

export const CATEGORIES_OF = AREAS.flatMap(([, list]) => list);
export const PROJECTS = CATEGORIES_OF.flatMap(([, list]) => list);
