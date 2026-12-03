import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ListChecks, Plus } from 'lucide-react';

import Button from '../components/common/Button.jsx';
import Card from '../components/common/Card.jsx';
import EmptyState from '../components/common/EmptyState.jsx';
import Modal from '../components/common/Modal.jsx';
import Skeleton from '../components/common/Skeleton.jsx';
import { usePageHeader } from '../components/layout/pageHeaderContext.js';
import RuleForm from '../components/rules/RuleForm.jsx';
import RuleRow from '../components/rules/RuleRow.jsx';
import { listCategories } from '../services/categoryService.js';
import {
  deleteRule,
  listRules,
  reorderRules,
  updateRule,
} from '../services/ruleService.js';
import { toast } from '../store/toastStore.js';

export default function RulesPage() {
  const { setAction } = usePageHeader();

  const [rules, setRules] = useState([]);
  const [categories, setCategories] = useState([]);
  const [error, setError] = useState(null);
  const [loaded, setLoaded] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [dragId, setDragId] = useState(null);
  const [dragOverId, setDragOverId] = useState(null);

  const latestRequest = useRef(0);
  const reorderRequest = useRef(0);

  const fetchRules = useCallback(async () => {
    const requestId = ++latestRequest.current;

    try {
      const result = await listRules();
      if (requestId !== latestRequest.current) return;
      setRules(result);
      setError(null);
    } catch (fetchError) {
      if (requestId !== latestRequest.current) return;
      setError(fetchError?.message ?? 'Could not load your rules. Try again.');
    } finally {
      if (requestId === latestRequest.current) setLoaded(true);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;

    listCategories()
      .then((result) => {
        if (!cancelled) setCategories(result);
      })
      .catch(() => {});

    // eslint-disable-next-line react-hooks/set-state-in-effect
    fetchRules();

    return () => {
      cancelled = true;
    };
  }, [fetchRules]);

  const categoryNameById = useMemo(
    () => new Map(categories.map((category) => [category.id, category.name])),
    [categories],
  );

  const openCreate = useCallback(() => {
    setEditing(null);
    setFormOpen(true);
  }, []);

  const openEdit = useCallback((rule) => {
    setEditing(rule);
    setFormOpen(true);
  }, []);

  const closeForm = useCallback(() => {
    setFormOpen(false);
    setEditing(null);
  }, []);

  useEffect(() => {
    setAction({
      label: 'New Rule',
      icon: Plus,
      onClick: openCreate,
    });
    return () => setAction(null);
  }, [setAction, openCreate]);

  function handleSaved(saved) {
    const wasEditing = Boolean(editing);

    setFormOpen(false);
    setEditing(null);
    toast.success(wasEditing ? 'Rule updated' : 'Rule created', {
      description: saved?.conditionValue,
    });
    fetchRules();
  }

  function handleReorder(sourceId, targetId) {
    if (!sourceId || !targetId || sourceId === targetId) return;

    const from = rules.findIndex((rule) => rule.id === sourceId);
    const to = rules.findIndex((rule) => rule.id === targetId);
    if (from === -1 || to === -1) return;

    const previous = rules;
    const next = [...rules];
    const [moved] = next.splice(from, 1);
    next.splice(to, 0, moved);

    const renumbered = next.map((rule, index) => ({
      ...rule,
      priority: index,
    }));
    setRules(renumbered);

    const requestId = ++reorderRequest.current;

    reorderRules(renumbered.map((rule) => rule.id))
      .then((saved) => {
        if (requestId === reorderRequest.current) setRules(saved);
      })
      .catch((reorderError) => {
        if (requestId !== reorderRequest.current) return;
        setRules(previous);
        toast.error('Could not save the new rule order', {
          description: reorderError?.message,
        });
      });
  }

  function handleMove(rule, direction) {
    const index = rules.findIndex((item) => item.id === rule.id);
    const targetIndex = index + direction;
    if (index === -1 || targetIndex < 0 || targetIndex >= rules.length) return;

    handleReorder(rule.id, rules[targetIndex].id);
  }

  function handleDragStart(event, rule) {
    setDragId(rule.id);
    if (event.dataTransfer) {
      event.dataTransfer.effectAllowed = 'move';
      event.dataTransfer.setData('text/plain', rule.id);
    }
  }

  function handleDragOver(event, rule) {
    event.preventDefault();
    if (event.dataTransfer) event.dataTransfer.dropEffect = 'move';
    if (dragOverId !== rule.id) setDragOverId(rule.id);
  }

  function handleDrop(event, rule) {
    event.preventDefault();
    const sourceId = event.dataTransfer?.getData('text/plain') || dragId;
    setDragId(null);
    setDragOverId(null);
    handleReorder(sourceId, rule.id);
  }

  function handleDragEnd() {
    setDragId(null);
    setDragOverId(null);
  }

  async function handleToggle(rule) {
    const previous = rules;
    const isActive = !rule.isActive;

    setRules((current) =>
      current.map((item) =>
        item.id === rule.id ? { ...item, isActive } : item,
      ),
    );

    try {
      const saved = await updateRule(rule.id, { isActive });
      setRules((current) =>
        current.map((item) =>
          item.id === rule.id ? { ...item, ...saved } : item,
        ),
      );
    } catch (toggleError) {
      setRules(previous);
      toast.error('Could not update the rule', {
        description: toggleError?.message,
      });
    }
  }

  async function handleDelete(rule) {
    if (!window.confirm(`Delete the rule for "${rule.conditionValue}"?`)) {
      return;
    }

    try {
      await deleteRule(rule.id);
      toast.success('Rule deleted', { description: rule.conditionValue });
      fetchRules();
    } catch (deleteError) {
      toast.error('Could not delete the rule', {
        description: deleteError?.message,
      });
    }
  }

  return (
    <div className="space-y-5">
      {error && (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 rounded-card border border-border bg-danger-subtle px-4 py-3 text-sm text-danger"
        >
          <span>{error}</span>
          <Button variant="ghost" size="sm" onClick={fetchRules}>
            Retry
          </Button>
        </div>
      )}

      {!loaded ? (
        <div className="space-y-2" aria-busy="true">
          <span className="sr-only">Loading categorisation rules…</span>
          {[0, 1, 2].map((key) => (
            <Skeleton key={key} className="h-14 w-full" />
          ))}
        </div>
      ) : rules.length === 0 ? (
        !error && (
          <EmptyState
            icon={ListChecks}
            title="No rules yet"
            description="Rules let you auto-categorize transactions — e.g. always mark Swiggy orders as Food. The first matching rule wins, so order matters."
            actionLabel="Create your first rule"
            onAction={openCreate}
          />
        )
      ) : (
        <Card padded={false}>
          <ol
            aria-label="Categorisation rules"
            className="divide-y divide-border"
          >
            {rules.map((rule, index) => (
              <RuleRow
                key={rule.id}
                rule={rule}
                position={index + 1}
                categoryName={
                  rule.actionCategory?.name ??
                  categoryNameById.get(rule.actionCategoryId)
                }
                isDragging={dragId === rule.id}
                isDragOver={dragOverId === rule.id && dragId !== rule.id}
                onDragStart={handleDragStart}
                onDragOver={handleDragOver}
                onDrop={handleDrop}
                onDragEnd={handleDragEnd}
                onMove={handleMove}
                onToggle={handleToggle}
                onEdit={openEdit}
                onDelete={handleDelete}
              />
            ))}
          </ol>
        </Card>
      )}

      <Modal
        open={formOpen}
        onClose={closeForm}
        title={editing ? 'Edit rule' : 'New rule'}
        description={
          editing
            ? 'Change what this rule matches or the category it assigns.'
            : 'When a transaction matches this condition, assign the category automatically.'
        }
        size="md"
      >
        <RuleForm
          rule={editing}
          categories={categories}
          onClose={closeForm}
          onSaved={handleSaved}
        />
      </Modal>
    </div>
  );
}
