'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { ChevronDown, ChevronRight, Columns2, Eye, FileText, FolderTree, PencilLine, Plus, Trash2 } from 'lucide-react';
import MarkdownRenderer from '@/components/MarkdownRenderer';

interface SectionNode {
  id: string;
  title: string;
  level: number;
  start: number;
  end: number;
  children: SectionNode[];
}

interface DocumentationExplorerProps {
  content: string;
  editable?: boolean;
  onChange?: (content: string) => void;
}

function parseSections(lines: string[]): SectionNode[] {
  const headings: Omit<SectionNode, 'end' | 'children'>[] = [];
  let fence: { marker: string; length: number } | null = null;
  const siblingCounts = new Map<string, number>();
  const parentIds: string[] = [];

  lines.forEach((line, index) => {
    const fenceMatch = line.match(/^\s{0,3}(`{3,}|~{3,})/);
    if (fenceMatch) {
      const marker = fenceMatch[1][0];
      if (!fence) fence = { marker, length: fenceMatch[1].length };
      else if (fence.marker === marker && fenceMatch[1].length >= fence.length) fence = null;
      return;
    }
    if (fence) return;

    const heading = line.match(/^\s{0,3}(#{1,6})\s+(.+?)\s*#*\s*$/);
    if (!heading) return;

    const level = heading[1].length;
    parentIds.length = level - 1;
    const parentId = parentIds[level - 2] || 'root';
    const countKey = `${parentId}:${heading[2].trim().toLowerCase()}`;
    const occurrence = (siblingCounts.get(countKey) || 0) + 1;
    siblingCounts.set(countKey, occurrence);
    const id = `${parentId}/${heading[2].trim().toLowerCase()}:${occurrence}`;
    parentIds[level - 1] = id;
    headings.push({ id, title: heading[2].trim(), level, start: index });
  });

  const nodes: SectionNode[] = [];
  const stack: SectionNode[] = [];
  for (let index = 0; index < headings.length; index += 1) {
    const heading = headings[index];
    let end = lines.length;
    for (let next = index + 1; next < headings.length; next += 1) {
      if (headings[next].level <= heading.level) {
        end = headings[next].start;
        break;
      }
    }

    const node: SectionNode = { ...heading, end, children: [] };
    while (stack.length && stack[stack.length - 1].level >= node.level) stack.pop();
    const parent = stack[stack.length - 1];
    if (parent) parent.children.push(node);
    else nodes.push(node);
    stack.push(node);
  }
  return nodes;
}

function flattenNodes(nodes: SectionNode[]): SectionNode[] {
  return nodes.flatMap((node) => [node, ...flattenNodes(node.children)]);
}

export default function DocumentationExplorer({
  content,
  editable = false,
  onChange,
}: DocumentationExplorerProps) {
  const lines = useMemo(() => content.split('\n'), [content]);
  const sections = useMemo(() => parseSections(lines), [lines]);
  const allSections = useMemo(() => flattenNodes(sections), [sections]);
  const firstHeadingStart = allSections[0]?.start ?? lines.length;
  const hasIntro = !allSections.length || lines.slice(0, firstHeadingStart).some((line) => line.trim());
  const introNode: SectionNode | null = hasIntro
    ? { id: 'root:introduction', title: 'Introduction', level: 0, start: 0, end: firstHeadingStart, children: [] }
    : null;
  const tree = [...(introNode ? [introNode] : []), ...sections];
  const allNodes = [...(introNode ? [introNode] : []), ...allSections];
  const [selectedStart, setSelectedStart] = useState<number | null>(null);
  const [expandedIds, setExpandedIds] = useState<string[]>(() => flattenNodes(sections).map((node) => node.id));
  const [editorView, setEditorView] = useState<'edit' | 'split' | 'preview'>('split');

  const selected = allNodes.find((node) => node.start === selectedStart) || allNodes[0] || null;
  const selectedContent = selected ? lines.slice(selected.start, selected.end).join('\n') : content;
  const previewContent = !editable && selected?.level
    ? selectedContent.replace(/^\s{0,3}#{1,6}\s+[^\n]*(?:\r?\n|$)/, '')
    : selectedContent;

  useEffect(() => {
    if (!allNodes.some((node) => node.start === selectedStart)) {
      setSelectedStart(allNodes[0]?.start ?? null);
    }
  }, [allNodes, selectedStart]);

  const updateSelectedContent = (nextSection: string) => {
    if (!selected || !onChange) return;
    onChange([
      ...lines.slice(0, selected.start),
      ...nextSection.split('\n'),
      ...lines.slice(selected.end),
    ].join('\n'));
  };

  const addSection = () => {
    if (!onChange) return;
    const enteredTitle = window.prompt('Section title');
    const title = enteredTitle?.trim().replace(/\s+/g, ' ').replace(/^#+\s*/, '');
    if (!title) return;

    const nextContent = `${content}${content && !content.endsWith('\n') ? '\n' : ''}\n## ${title}\n`;
    const sectionStart = nextContent.split('\n').lastIndexOf(`## ${title}`);
    onChange(nextContent);
    setSelectedStart(sectionStart);
  };

  const deleteSelectedSection = () => {
    if (!selected || !onChange) return;
    if (!window.confirm(`Delete "${selected.title}" and its subsections?`)) return;

    const remainingSections = allNodes.filter((node) => (
      node.id !== selected.id && !(node.start >= selected.start && node.start < selected.end)
    ));
    const nextSelected = remainingSections.find((node) => node.start >= selected.end)
      || [...remainingSections].reverse().find((node) => node.start < selected.start);
    onChange([...lines.slice(0, selected.start), ...lines.slice(selected.end)].join('\n'));
    setSelectedStart(nextSelected?.start ?? null);
  };

  const toggleExpanded = (id: string) => {
    setExpandedIds((current) => current.includes(id)
      ? current.filter((expandedId) => expandedId !== id)
      : [...current, id]);
  };

  const renderTree = (nodes: SectionNode[], depth = 0): React.ReactNode => nodes.map((node) => {
    const hasChildren = node.children.length > 0;
    const expanded = expandedIds.includes(node.id);
    const active = selected?.start === node.start;
    return (
      <React.Fragment key={node.id}>
        <div className="flex items-center gap-1 pr-2" style={{ paddingLeft: `${depth * 14 + 8}px` }}>
          <button
            type="button"
            onClick={() => hasChildren && toggleExpanded(node.id)}
            aria-label={`${expanded ? 'Collapse' : 'Expand'} ${node.title}`}
            aria-expanded={hasChildren ? expanded : undefined}
            className={`w-6 h-8 flex items-center justify-center shrink-0 rounded-md ${
              hasChildren ? 'text-[#94A3B8] hover:text-white hover:bg-white/10' : 'text-transparent'
            }`}
            tabIndex={hasChildren ? 0 : -1}
          >
            {hasChildren ? (expanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />) : <span className="w-3" />}
          </button>
          <button
            type="button"
            onClick={() => {
              setSelectedStart(node.start);
              if (hasChildren && !expanded) setExpandedIds((current) => [...current, node.id]);
            }}
            aria-current={active ? 'page' : undefined}
            className={`min-w-0 flex-1 flex items-center gap-2 rounded-lg px-2 py-1.5 text-left text-xs transition-colors ${
              active ? 'bg-blue-500/15 text-blue-200' : 'text-[#A8B3C7] hover:bg-white/5 hover:text-white'
            }`}
          >
            {hasChildren ? <FolderTree size={14} className="shrink-0 text-blue-400" /> : <FileText size={14} className="shrink-0 text-[#64748B]" />}
            <span className="truncate">{node.title}</span>
          </button>
        </div>
        {hasChildren && expanded && renderTree(node.children, depth + 1)}
      </React.Fragment>
    );
  });

  if (!content && !editable) return null;

  return (
    <div className="overflow-hidden rounded-2xl border border-white/10 bg-[#090D16]/90">
      <div className="grid min-h-[420px] lg:grid-cols-[250px_minmax(0,1fr)]">
        <aside className="border-b border-white/10 bg-[#0C1220] lg:border-b-0 lg:border-r">
          <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
            <div className="flex items-center gap-2 text-xs font-semibold text-white">
              <FolderTree size={15} className="text-blue-400" />
              Explorer
            </div>
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-mono text-[#64748B]">{allSections.length} sections</span>
              {editable && (
                <>
                  <button
                    type="button"
                    onClick={addSection}
                    aria-label="Add documentation section"
                    title="Add section"
                    className="flex h-7 w-7 items-center justify-center rounded-lg text-[#94A3B8] transition-colors hover:bg-blue-500/15 hover:text-blue-300"
                  >
                    <Plus size={15} />
                  </button>
                  <button
                    type="button"
                    onClick={deleteSelectedSection}
                    disabled={!selected}
                    aria-label={`Delete ${selected?.title || 'selected'} section`}
                    title="Delete selected section"
                    className="flex h-7 w-7 items-center justify-center rounded-lg text-[#94A3B8] transition-colors hover:bg-rose-500/10 hover:text-rose-300 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <Trash2 size={14} />
                  </button>
                </>
              )}
            </div>
          </div>
          <nav aria-label="Documentation sections" className="max-h-64 space-y-0.5 overflow-y-auto py-2 lg:max-h-[620px]">
            {tree.length ? renderTree(tree) : (
              <p className="px-4 py-3 text-xs text-[#64748B]">No sections yet. Add headings such as ## Architecture.</p>
            )}
          </nav>
        </aside>

        <section className="min-w-0">
          <div className="flex items-center justify-between gap-3 border-b border-white/10 px-4 py-3">
            <div className="flex min-w-0 items-center gap-2">
              {editable ? <PencilLine size={15} className="shrink-0 text-blue-400" /> : <FileText size={15} className="shrink-0 text-blue-400" />}
              <h3 className="truncate text-sm font-semibold text-white">{selected?.title || 'Documentation'}</h3>
            </div>
            {editable && <span className="shrink-0 text-[10px] font-mono text-[#64748B]">Markdown</span>}
          </div>

          {editable ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 px-4 py-2">
                <p className="text-[10px] text-[#64748B]">Changes appear in the preview as you type.</p>
                <div aria-label="Markdown editor view" className="flex items-center gap-1 rounded-lg border border-white/10 bg-[#0C1220] p-1" role="group">
                  <button
                    type="button"
                    aria-pressed={editorView === 'edit'}
                    onClick={() => setEditorView('edit')}
                    className={`flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-[10px] font-medium transition-colors ${editorView === 'edit' ? 'bg-blue-500/20 text-blue-200' : 'text-[#94A3B8] hover:text-white'}`}
                  >
                    <PencilLine size={12} /> Edit
                  </button>
                  <button
                    type="button"
                    aria-pressed={editorView === 'split'}
                    onClick={() => setEditorView('split')}
                    className={`flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-[10px] font-medium transition-colors ${editorView === 'split' ? 'bg-blue-500/20 text-blue-200' : 'text-[#94A3B8] hover:text-white'}`}
                  >
                    <Columns2 size={12} /> Split
                  </button>
                  <button
                    type="button"
                    aria-pressed={editorView === 'preview'}
                    onClick={() => setEditorView('preview')}
                    className={`flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-[10px] font-medium transition-colors ${editorView === 'preview' ? 'bg-blue-500/20 text-blue-200' : 'text-[#94A3B8] hover:text-white'}`}
                  >
                    <Eye size={12} /> Preview
                  </button>
                </div>
              </div>
              <div className={`grid min-h-[360px] ${editorView === 'split' ? 'xl:grid-cols-2' : ''}`}>
                {editorView !== 'preview' && (
                  <div className="min-w-0 border-b border-white/10 xl:border-b-0 xl:border-r">
                    <div className="border-b border-white/5 px-4 py-2 text-[10px] font-mono uppercase tracking-wider text-blue-300">Edit section</div>
                    <textarea
                      aria-label={`Edit ${selected?.title || 'documentation'}`}
                      value={selectedContent}
                      onChange={(event) => updateSelectedContent(event.target.value)}
                      placeholder={'## Architecture\nDescribe this section...'}
                      spellCheck={false}
                      className="min-h-[320px] w-full resize-y bg-transparent p-4 font-mono text-xs leading-6 text-slate-200 outline-none placeholder:text-slate-600 xl:h-[520px]"
                    />
                  </div>
                )}
                {editorView !== 'edit' && (
                  <div className="min-w-0">
                    <div className="border-b border-white/5 px-4 py-2 text-[10px] font-mono uppercase tracking-wider text-emerald-300">Live preview</div>
                    <div key={selected?.id || 'empty-preview'} className="content-panel-enter max-h-[560px] min-h-[320px] overflow-y-auto p-4">
                      {selectedContent.trim()
                        ? <MarkdownRenderer content={selectedContent} />
                        : <p className="text-xs italic text-[#64748B]">Start writing to preview this section.</p>}
                    </div>
                  </div>
                )}
              </div>
            </>
          ) : (
            <div key={selected?.id || 'empty-document'} className="content-panel-enter max-h-[680px] min-h-[320px] overflow-y-auto p-5 sm:p-7">
              {previewContent.trim()
                ? <MarkdownRenderer content={previewContent} />
                : <p className="text-sm text-[#64748B]">This section is empty.</p>}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
