// Specific task signals keep recommendations at skill level rather than repository level.
const signals = {
  'find-skills': ['find skills','discover skills','skill discovery','install skills'],
  'ponytail': ['simplify','overengineering','minimal code','cleanup'],
  'ponytail-review': ['simplification review','overengineering review','complexity review'],
  'systematic-debugging': ['debug','debugging','bug','root cause','regression'],
  'diagnosing-bugs': ['diagnose','bug','debugging','root cause'],
  'test-driven-development': ['test driven development','tdd','red green'],
  'tdd': ['test driven development','tdd','red green'],
  'verification-before-completion': ['verify','verification','completion checks'],
  'code-review': ['code review','review code','pull request review'],
  'domain-modeling': ['domain modeling','domain model','bounded context'],
  'security-audit': ['security','audit','authorization','vulnerability','authentication','rls'],
  'archify': ['architecture','system design','architecture diagram','codebase diagram'],
  'archify-pr': ['pr diagram','pull request diagram','pr walkthrough'],
  'hyperframes': ['video','animation','motion graphics','render video'],
  'design': ['ui design','interface design','visual design'],
  'design-system': ['design system','design tokens','component library'],
  'ui-styling': ['ui styling','css styling','responsive styling'],
  'hallmark': ['visual critique','generic ui'],
  'unslop': ['interface refinement','ui polish'],
  'impeccable': ['design critique','ui polish','interaction design'],
  'review': ['review','pull request'],
  'qa': ['qa','browser testing','quality assurance'],
  'build-check': ['build check','build failure','build'],
  'canary': ['canary','deployment verification'],
  'gstack-ship': ['release','ship','shipping'],
  'morning-brief': ['news','morning briefing','daily briefing','politics','economy']
};
const normalize = value => ' ' + value.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim() + ' ';
export function rankSkills(catalog, query) {
  const q = normalize(query);
  return Object.entries(catalog).flatMap(([id, source]) =>
    Object.keys(source.skills).map(name => {
      const matches = (signals[name] || []).filter(term => q.includes(normalize(term)));
      const exact = q.includes(normalize(name));
      return { name, id, source, matches, score: (exact ? 10 : 0) +
        matches.reduce((n, term) => n + (term.includes(' ') ? 3 : 1), 0) };
    })
  ).filter(x => x.score > 0).sort((a,b) => b.score - a.score || a.name.localeCompare(b.name));
}
