'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { settings as settingsSchema } from '@/shared/schema';
import type { SettingsGroupName } from '@/shared/types/domain';
import { AdminApiError } from '../api/admin-api';
import type { AdminSettings } from '../api/api-types';
import { AdminHead } from '../components/AdminHead.client';
import { SchemaFields } from '../components/SchemaFields.client';
import { collectFormValues, focusFirstField } from '../lib/collect-form';
import { useAdmin } from '../use-admin';

const EDITABLE_GROUPS: SettingsGroupName[] = ['links', 'announcement'];

function SettingsGroupForm({
  group,
  settings,
}: {
  group: SettingsGroupName;
  settings: AdminSettings;
}) {
  const { api, toast, handleError } = useAdmin();
  const definition = settingsSchema[group];
  const [errors, setErrors] = useState<Record<string, string>>({});

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    try {
      await api.saveSettings({ [group]: collectFormValues(form, definition.fields) });
      toast('اتحفظ');
    } catch (error) {
      if (error instanceof AdminApiError && error.status === 422) {
        setErrors(error.fields || {});
        focusFirstField(form, error.fields || {});
      }
      handleError(error);
    }
  }

  return (
    <form className="panel sketch" data-g={group} noValidate onSubmit={onSubmit}>
      <h2 className="t-h4">{definition.label}</h2>
      <div className={group === 'links' ? 'grid grid--2' : ''}>
        <SchemaFields fields={definition.fields} values={settings[group]} errors={errors} />
      </div>
      <button className="btn sketch" type="submit">
        حفظ {definition.label.split(' (')[0]}
      </button>
    </form>
  );
}

export function SettingsView() {
  const { api, handleError } = useAdmin();
  const [settings, setSettings] = useState<AdminSettings | null>(null);

  useEffect(() => {
    api.getSettings().then(setSettings).catch(handleError);
  }, [api, handleError]);

  return (
    <>
      <AdminHead title="إعدادات الموقع" />
      {settings ? (
        EDITABLE_GROUPS.map((group) => (
          <SettingsGroupForm key={group} group={group} settings={settings} />
        ))
      ) : (
        <p className="muted">جاري التحميل...</p>
      )}
    </>
  );
}
