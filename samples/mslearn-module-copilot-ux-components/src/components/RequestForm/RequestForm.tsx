import * as React from 'react';
import { Button, Field, Input, MessageBar, MessageBarBody, Select, Text, Textarea } from '@fluentui/react-components';

import { CATEGORIES, PRIORITIES, type Category, type ICurrentUser, type INewItRequest, type Priority } from '../../models/IItRequest';
import RequestBadge from '../shared/RequestBadge';
import styles from '../shared/styles.module.scss';
import ThemedCard from '../shared/ThemedCard';

export interface IRequestFormProps {
  theme?: string;
  // Prefilled from Microsoft Graph by the host wrapper.
  user: ICurrentUser;
  managerName: string;
  // Starting values from the tool arguments.
  initialSummary?: string;
  initialCategory?: Category;
  // Saves the request and returns the new ID, plus whether chat was told.
  onSubmit: (request: INewItRequest) => Promise<{ requestId: number; chatUpdated: boolean }>;
}

// A React form built from Fluent UI controls. It knows nothing about SPFx
// or Copilot: data comes in through props and the submit goes out through
// onSubmit.
export default function RequestForm(props: IRequestFormProps): React.ReactElement {
  const [title, setTitle] = React.useState(props.initialSummary ?? '');
  const [category, setCategory] = React.useState<Category>(props.initialCategory ?? 'Hardware');
  const [priority, setPriority] = React.useState<Priority>('Normal');
  const [deviceOrApp, setDeviceOrApp] = React.useState('');
  const [description, setDescription] = React.useState('');
  const [showError, setShowError] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const [saveError, setSaveError] = React.useState(false);
  const [result, setResult] = React.useState<{ requestId: number; chatUpdated: boolean }>();
  const summaryInput = React.useRef<HTMLInputElement>(null);

  const submit = async (event: React.FormEvent): Promise<void> => {
    event.preventDefault();
    // The summary is the only required field.
    if (!title.trim()) {
      setShowError(true);
      summaryInput.current?.focus();
      return;
    }
    setSaving(true);
    setSaveError(false);
    try {
      setResult(await props.onSubmit({ title: title.trim(), category, priority, deviceOrApp, description }));
    } catch {
      setSaveError(true);
    } finally {
      setSaving(false);
    }
  };

  // After a successful submit, swap the form for a confirmation.
  if (result) {
    return (
      <ThemedCard title={`Request #${result.requestId} submitted`} theme={props.theme}>
        <div className={styles.badges}>
          <RequestBadge value={category} />
          <RequestBadge value={priority} />
          <RequestBadge value="Pending" />
        </div>
        <Text>
          Saved to the IT Requests list.
          {props.managerName && ` Your manager, ${props.managerName}, is copied on the record.`}
        </Text>
        {!result.chatUpdated && (
          <MessageBar intent="warning">
            <MessageBarBody>Copilot wasn&apos;t notified. Mention the request number in chat.</MessageBarBody>
          </MessageBar>
        )}
      </ThemedCard>
    );
  }

  return (
    <ThemedCard title="New IT request" theme={props.theme}>
      <div className={styles.prefill}>
        <Text weight="semibold" className={styles.prefillTitle}>Prefilled from Microsoft Graph</Text>
        <Text className={styles.muted}>Requester</Text><Text>{props.user.displayName}</Text>
        <Text className={styles.muted}>Email</Text><Text>{props.user.mail}</Text>
        <Text className={styles.muted}>Department</Text><Text>{props.user.department || '—'}</Text>
        <Text className={styles.muted}>Manager</Text><Text>{props.managerName || '—'}</Text>
      </div>

      <form className={styles.stack} onSubmit={submit} noValidate>
        {saveError && (
          <MessageBar intent="error">
            <MessageBarBody>Could not save your request. Please try again.</MessageBarBody>
          </MessageBar>
        )}
        <Field
          label="Summary"
          required
          validationMessage={showError && !title.trim() ? 'Add a short summary so the service desk knows what this is about.' : undefined}
        >
          <Input ref={summaryInput} value={title} maxLength={120} onChange={(_, data) => setTitle(data.value)} />
        </Field>

        <div className={styles.row}>
          <Field label="Category">
            <Select value={category} onChange={(_, data) => setCategory(data.value as Category)}>
              {CATEGORIES.map(c => <option key={c}>{c}</option>)}
            </Select>
          </Field>
          <Field label="Priority">
            <Select value={priority} onChange={(_, data) => setPriority(data.value as Priority)}>
              {PRIORITIES.map(p => <option key={p}>{p}</option>)}
            </Select>
          </Field>
        </div>

        <Field label="Device or app" hint="Optional">
          <Input value={deviceOrApp} onChange={(_, data) => setDeviceOrApp(data.value)} />
        </Field>

        <Field label="Details">
          <Textarea rows={3} value={description} onChange={(_, data) => setDescription(data.value)} />
        </Field>

        <div className={styles.actions}>
          <Button type="submit" appearance="primary" disabled={saving}>
            {saving ? 'Submitting…' : 'Submit request'}
          </Button>
        </div>
      </form>
    </ThemedCard>
  );
}
