import { useMemo, useState } from 'react';

import Button from '../common/Button.jsx';
import Input from '../common/Input.jsx';
import Select from '../common/Select.jsx';
import { createRule, updateRule } from '../../services/ruleService.js';
import { formatRupeesInput, rupeesToPaise } from '../../utils/formatters.js';

const CONDITION_OPTIONS = [
  { value: 'description_contains', label: 'Description contains' },
  { value: 'amount_greater_than', label: 'Amount greater than' },
];

function initialValue(rule) {
  if (!rule) return '';

  if (rule.conditionType === 'amount_greater_than') {
    const amount = Number(rule.conditionValue);
    return Number.isFinite(amount)
      ? formatRupeesInput(amount)
      : rule.conditionValue;
  }

  return rule.conditionValue;
}

export default function RuleForm({
  rule = null,
  categories = [],
  onClose,
  onSaved,
}) {
  const editing = Boolean(rule);

  const [values, setValues] = useState({
    conditionType: rule?.conditionType ?? 'description_contains',
    value: initialValue(rule),
    actionCategoryId: rule?.actionCategoryId ?? '',
  });
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState(null);

  const isAmount = values.conditionType === 'amount_greater_than';

  const categoryOptions = useMemo(
    () => [
      { value: '', label: 'Select a category…' },
      ...categories.map((category) => ({
        value: category.id,
        label: category.name,
      })),
    ],
    [categories],
  );

  const valueHint = useMemo(() => {
    if (!isAmount) return 'Matches anywhere in the description, ignoring case.';
    if (!values.value.trim()) return 'Entered in rupees, stored in paise.';

    const paise = rupeesToPaise(values.value);
    return paise === null
      ? 'Enter an amount like 100 or 1,500.50'
      : `Stored as ${paise} paise`;
  }, [isAmount, values.value]);

  function setField(name, value) {
    setValues((prev) => ({ ...prev, [name]: value }));
    setErrors((prev) => (prev[name] ? { ...prev, [name]: undefined } : prev));
  }

  function setConditionType(conditionType) {
    setValues((prev) => ({ ...prev, conditionType, value: '' }));
    setErrors((prev) => ({
      ...prev,
      conditionType: undefined,
      conditionValue: undefined,
    }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (submitting) return;

    const next = {};
    const value = values.value.trim();
    let conditionValue = value;
    let paise = null;

    if (!value) {
      next.conditionValue = 'Enter a value to match';
    } else if (isAmount) {
      paise = rupeesToPaise(value);
      if (paise === null) {
        next.conditionValue = 'Enter an amount like 100 or 1,500.50';
      } else {
        conditionValue = String(paise);
      }
    }

    if (!values.actionCategoryId) {
      next.actionCategoryId = 'Choose a category';
    }

    setErrors(next);
    if (Object.keys(next).length > 0) return;

    setSubmitting(true);
    setSubmitError(null);

    const payload = {
      conditionType: values.conditionType,
      conditionValue,
      actionCategoryId: values.actionCategoryId,
    };

    try {
      const saved = editing
        ? await updateRule(rule.id, payload)
        : await createRule(payload);

      onSaved(saved);
    } catch (error) {
      if (error?.details && typeof error.details === 'object') {
        const fields = ['conditionType', 'conditionValue', 'actionCategoryId'];
        const fieldErrors = {};
        const other = [];

        for (const [key, message] of Object.entries(error.details)) {
          if (fields.includes(key)) fieldErrors[key] = message;
          else other.push(message);
        }

        setErrors(fieldErrors);
        setSubmitError(other.length > 0 ? other.join(' ') : null);
      } else {
        setSubmitError(error?.message ?? 'Could not save the rule');
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-4">
      <Select
        label="Condition"
        options={CONDITION_OPTIONS}
        value={values.conditionType}
        onChange={(event) => setConditionType(event.target.value)}
        error={errors.conditionType}
        autoFocus
      />

      <Input
        label="Value"
        inputMode={isAmount ? 'decimal' : 'text'}
        autoComplete="off"
        placeholder={isAmount ? '100.00' : 'Swiggy'}
        value={values.value}
        onChange={(event) => setField('value', event.target.value)}
        error={errors.conditionValue}
        helperText={!errors.conditionValue ? valueHint : undefined}
      />

      <Select
        label="Categorize as"
        options={categoryOptions}
        value={values.actionCategoryId}
        onChange={(event) => setField('actionCategoryId', event.target.value)}
        error={errors.actionCategoryId}
      />

      {submitError && (
        <p
          role="alert"
          className="rounded-control bg-danger-subtle px-3 py-2 text-sm text-danger"
        >
          {submitError}
        </p>
      )}

      <Button type="submit" fullWidth size="lg" loading={submitting}>
        {submitting ? 'Saving…' : editing ? 'Save changes' : 'Create rule'}
      </Button>

      <Button
        type="button"
        variant="ghost"
        fullWidth
        onClick={onClose}
        disabled={submitting}
      >
        Cancel
      </Button>
    </form>
  );
}
