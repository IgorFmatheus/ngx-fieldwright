import { DEFAULT_DEFINITION_LIMITS } from './limits';
import { parseDefinition } from './parse-definition';
import { definitionSchema } from './schema/definition.schema';
import { analyzeSemantics } from './semantics/checks';
import { DependencyGraph, findCycles, type DependencyNode } from './semantics/cycles';
import { expectIssues, expectValid } from './testing/expect-issues';
import { definitionWith, field, manyFields, text } from './testing/fixtures';

const equals = (name: string, value: unknown) => ({ field: name, op: 'equals', value });

describe('dependency graph', () => {
  it('links visibility to the group, required to visibility, and conditions to what they read', () => {
    const graph = new DependencyGraph();
    for (const node of ['g:visible', 'g.a:visible', 'g.a:required'] as const)
      graph.addNode(node, []);
    graph.addEdge('g.a:visible', 'g:visible', null);
    graph.addEdge('g.a:required', 'g.a:visible', null);
    expect(graph.edgesFrom('g.a:required').map((edge) => edge.to)).toEqual(['g.a:visible']);
    expect(findCycles(graph)).toEqual([]);
  });

  it('builds the edges from a definition', () => {
    // a is visible when b equals x; c is required when a is visible; g.d is required when c is required.
    const definition = definitionSchema.parse(
      definitionWith(
        text('a', { visibleWhen: equals('b', 'x') }),
        text('b'),
        text('c', { requiredWhen: { field: 'a', is: 'visible' } }),
        field('group', 'g', {
          fields: [text('d', { requiredWhen: { field: 'c', is: 'required' } })],
        }),
      ),
    );
    const { issues, graph } = analyzeSemantics(definition, { limits: DEFAULT_DEFINITION_LIMITS });
    const edges = (from: DependencyNode) => graph.edgesFrom(from).map((edge) => edge.to);

    expect(issues).toEqual([]);
    expect(graph.nodes()).toEqual([
      'a:visible',
      'a:required',
      'b:visible',
      'b:required',
      'c:visible',
      'c:required',
      'g:visible',
      'g.d:visible',
      'g.d:required',
    ]);
    expect(edges('a:visible')).toEqual(['b:visible']);
    expect(edges('a:required')).toEqual(['a:visible']);
    expect(edges('c:required')).toEqual(['c:visible', 'a:visible']);
    expect(edges('g.d:visible')).toEqual(['g:visible']);
    expect(edges('g.d:required')).toEqual(['g.d:visible', 'c:required']);
    expect(graph.edgesFrom('a:visible')[0].source).toEqual(['fields', 0, 'visibleWhen']);
    expect(graph.edgesFrom('a:required')[0].source).toBeNull();
  });
});

describe('cycle detection', () => {
  it('rejects two fields that hide each other, with the path', () => {
    const [issue] = expectIssues(
      definitionWith(
        text('a', { visibleWhen: equals('b', 'x') }),
        text('b', { visibleWhen: equals('a', 'y') }),
      ),
      ['cycle@fields[0].visibleWhen'],
    );
    expect(issue.message).toContain('a:visible → b:visible → a:visible');
  });

  it('rejects a field required on its own required state', () => {
    const [issue] = expectIssues(
      definitionWith(text('a', { requiredWhen: { field: 'a', is: 'required' } })),
      ['cycle@fields[0].requiredWhen'],
    );
    expect(issue.message).toContain('a:required → a:required');
  });

  it('rejects a field visible on its own value', () => {
    const [issue] = expectIssues(definitionWith(text('a', { visibleWhen: equals('a', 'x') })), [
      'cycle@fields[0].visibleWhen',
    ]);
    expect(issue.message).toContain('a:visible → a:visible');
  });

  it('rejects a group whose visibility depends on its own field', () => {
    const [issue] = expectIssues(
      definitionWith(field('group', 'g', { fields: [text('x')], visibleWhen: equals('g.x', 'y') })),
      ['cycle@fields[0].visibleWhen'],
    );
    expect(issue.message).toContain('g:visible → g.x:visible → g:visible');
  });

  it('rejects a cycle that goes through required and visible states', () => {
    // a is visible when b is required; b is required when a equals x.
    const [issue] = expectIssues(
      definitionWith(
        text('a', { visibleWhen: { field: 'b', is: 'required' } }),
        text('b', { requiredWhen: equals('a', 'x') }),
      ),
      ['cycle@fields[0].visibleWhen'],
    );
    expect(issue.message).toContain('a:visible → b:required → a:visible');
  });

  it('accepts a chain without a cycle', () => {
    expectValid(
      definitionWith(
        text('a'),
        text('b', { visibleWhen: equals('a', 'x') }),
        text('c', { requiredWhen: { field: 'b', is: 'visible' } }),
      ),
    );
  });

  it('ignores value-rule conditions, which no state depends on', () => {
    expectValid(
      definitionWith(text('a', { rules: [{ op: 'minLength', value: 2, when: equals('a', 'x') }] })),
    );
  });

  it('reports each distinct cycle once', () => {
    // a ↔ b and c ↔ d: two separate cycles; a also reads b a second time in a composite.
    const issues = expectIssues(
      definitionWith(
        text('a', { visibleWhen: { any: [equals('b', 'x'), equals('b', 'y')] } }),
        text('b', { visibleWhen: equals('a', 'x') }),
        text('c', { visibleWhen: equals('d', 'x') }),
        text('d', { visibleWhen: equals('c', 'x') }),
      ),
      ['cycle@fields[0].visibleWhen', 'cycle@fields[2].visibleWhen'],
    );
    expect(issues.map((issue) => issue.message)).toEqual([
      expect.stringContaining('a:visible → b:visible → a:visible'),
      expect.stringContaining('c:visible → d:visible → c:visible'),
    ]);
  });

  it('validates 500 fields with chained conditions in well under a second', () => {
    const definition = manyFields(500);
    definition.fields.forEach((item, i) => {
      if (i > 0) (item as Record<string, unknown>)['visibleWhen'] = equals(`f${i}`, 'x');
    });
    const start = performance.now();
    const result = parseDefinition(definition);
    const elapsed = performance.now() - start;
    expect(result.ok).toBe(true);
    expect(elapsed).toBeLessThan(1_000);
  });
});
