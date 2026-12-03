import { ArrowRight, GripVertical, Pencil, Trash2 } from 'lucide-react';

import Badge from '../common/Badge.jsx';
import Button from '../common/Button.jsx';
import { categoryTone } from '../../utils/categoryColors.js';
import { formatMoney } from '../../utils/formatters.js';

function conditionText(rule) {
  if (rule.conditionType === 'amount_greater_than') {
    const amount = Number(rule.conditionValue);
    return Number.isFinite(amount)
      ? `amount is greater than ${formatMoney(amount)}`
      : `amount is greater than ${rule.conditionValue}`;
  }

  return `description contains "${rule.conditionValue}"`;
}

export default function RuleRow({
  rule,
  position,
  categoryName,
  isDragging = false,
  isDragOver = false,
  onDragStart,
  onDragOver,
  onDrop,
  onDragEnd,
  onToggle,
  onEdit,
  onDelete,
  onMove,
}) {
  const name = categoryName ?? rule.actionCategory?.name ?? 'a category';

  return (
    <li
      data-rule-id={rule.id}
      draggable
      onDragStart={(event) => onDragStart?.(event, rule)}
      onDragOver={(event) => onDragOver?.(event, rule)}
      onDrop={(event) => onDrop?.(event, rule)}
      onDragEnd={onDragEnd}
      className={[
        'group flex items-center gap-3 px-3 py-3 transition-colors sm:px-4',
        isDragging ? 'opacity-40' : rule.isActive ? '' : 'opacity-60',
        isDragOver ? 'bg-primary-subtle' : 'hover:bg-bg-subtle',
      ]
        .filter(Boolean)
        .join(' ')}
    >
      <button
        type="button"
        aria-label={`Reorder rule ${position}`}
        onKeyDown={(event) => {
          if (event.key === 'ArrowUp') {
            event.preventDefault();
            onMove?.(rule, -1);
          } else if (event.key === 'ArrowDown') {
            event.preventDefault();
            onMove?.(rule, 1);
          }
        }}
        className="inline-flex size-8 shrink-0 cursor-grab items-center justify-center rounded-control text-text-tertiary transition-colors hover:bg-bg-subtle hover:text-text focus-visible:text-text active:cursor-grabbing"
      >
        <GripVertical className="size-4" aria-hidden="true" />
      </button>

      <span
        aria-hidden="true"
        className={`inline-flex size-6 shrink-0 items-center justify-center rounded-pill text-xs font-semibold tabular-nums ${
          rule.isActive
            ? 'bg-primary-subtle text-primary-on-subtle'
            : 'bg-bg-subtle text-text-secondary'
        }`}
      >
        {position}
      </span>

      <p
        className={`min-w-0 flex-1 text-sm leading-relaxed ${
          rule.isActive ? 'text-text' : 'text-text-secondary'
        }`}
      >
        <span className="font-medium">If</span> {conditionText(rule)}{' '}
        <ArrowRight
          className="inline size-3.5 -translate-y-px text-text-tertiary"
          aria-hidden="true"
        />{' '}
        <span className="font-medium">categorize as</span>{' '}
        <Badge size="sm" tone={categoryTone(name)}>
          {name}
        </Badge>
      </p>

      <button
        type="button"
        role="switch"
        aria-checked={rule.isActive}
        aria-label={`Toggle rule ${position}`}
        onClick={() => onToggle?.(rule)}
        className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-pill transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
          rule.isActive ? 'bg-primary' : 'bg-border-strong'
        }`}
      >
        <span
          className={`inline-block size-4 rounded-pill bg-white shadow-sm transition-transform duration-200 ${
            rule.isActive ? 'translate-x-4' : 'translate-x-0.5'
          }`}
          aria-hidden="true"
        />
      </button>

      <div className="flex shrink-0 items-center gap-1">
        <Button
          variant="ghost"
          size="sm"
          iconOnly
          icon={Pencil}
          onClick={() => onEdit?.(rule)}
          aria-label={`Edit rule ${position}`}
          className="opacity-100 transition-opacity sm:opacity-0 sm:group-hover:opacity-100 sm:focus-visible:opacity-100"
        />

        <button
          type="button"
          onClick={() => onDelete?.(rule)}
          aria-label={`Delete rule ${position}`}
          className="inline-flex size-8 shrink-0 items-center justify-center rounded-control text-text-secondary transition-colors opacity-100 enabled:hover:bg-danger-subtle enabled:hover:text-danger sm:opacity-0 sm:group-hover:opacity-100 sm:focus-visible:opacity-100"
        >
          <Trash2 className="size-3.5" aria-hidden="true" />
        </button>
      </div>
    </li>
  );
}
