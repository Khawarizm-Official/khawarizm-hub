'use client';

import { collectionNames, collections, settings as settingsSchema } from '@/shared/schema';
import type { CollectionPermissions, TokenPermissions } from '@/shared/types/ai';
import type { CollectionName } from '@/shared/types/domain';
import { MODE_LABELS, READ_LABELS, SETTINGS_MODE_LABELS } from '../../lib/admin-text';
import { AI_SETTINGS_GROUPS } from '../../lib/ai-settings-groups';

interface PermissionMatrixProps {
  permissions: TokenPermissions;
  onChange: (next: TokenPermissions) => void;
}

function Select({
  name,
  options,
  value,
  onChange,
}: {
  name: string;
  options: Record<string, string>;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <select
      className="input"
      name={name}
      aria-label={name}
      value={value}
      onChange={(e) => onChange(e.target.value)}
    >
      {Object.entries(options).map(([optionValue, label]) => (
        <option value={optionValue} key={optionValue}>
          {label}
        </option>
      ))}
    </select>
  );
}

type PermissionKey = 'create' | 'update' | 'delete' | 'publish';

/** The per-collection permission table, the denied-fields lists and the settings table of a token. */
export function PermissionMatrix({ permissions, onChange }: PermissionMatrixProps) {
  const updateCollection = (name: CollectionName, patch: Partial<CollectionPermissions>) =>
    onChange({
      ...permissions,
      collections: {
        ...permissions.collections,
        [name]: { ...permissions.collections[name], ...patch },
      },
    });

  const modeCell = (name: CollectionName, key: PermissionKey) => (
    <Select
      name={`${key}:${name}`}
      options={MODE_LABELS}
      value={permissions.collections[name][key] || 'deny'}
      onChange={(value) =>
        updateCollection(name, { [key]: value } as Partial<CollectionPermissions>)
      }
    />
  );

  return (
    <>
      <div className="mx">
        <table className="mx__t">
          <thead>
            <tr>
              <th>المحتوى</th>
              <th>قراءة</th>
              <th>إضافة</th>
              <th>تعديل</th>
              <th>حذف</th>
              <th>نشر</th>
            </tr>
          </thead>
          <tbody>
            {collectionNames.map((name) => {
              const definition = collections[name];
              const hasPublished = definition.fields.some((field) => field.key === 'published');
              return (
                <tr key={name}>
                  <th scope="row">{definition.label}</th>
                  <td>
                    <Select
                      name={'r:' + name}
                      options={READ_LABELS}
                      value={permissions.collections[name].read || 'none'}
                      onChange={(value) =>
                        updateCollection(name, { read: value as CollectionPermissions['read'] })
                      }
                    />
                  </td>
                  <td>{definition.noCreate ? '—' : modeCell(name, 'create')}</td>
                  <td>{modeCell(name, 'update')}</td>
                  <td>{modeCell(name, 'delete')}</td>
                  <td>{hasPublished ? modeCell(name, 'publish') : '—'}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {collectionNames
        .filter((name) => !collections[name].noCreate)
        .map((name) => (
          <details className="deny" key={name}>
            <summary>حقول ممنوعة على الـ AI في «{collections[name].label}»</summary>
            <div className="cluster">
              {collections[name].fields
                .filter((field) => !field.readonly && field.key !== 'published')
                .map((field) => {
                  const denied = permissions.collections[name].denyFields || [];
                  return (
                    <label className="switch" key={field.key}>
                      <input
                        type="checkbox"
                        data-deny={name}
                        value={field.key}
                        checked={denied.includes(field.key)}
                        onChange={(event) =>
                          updateCollection(name, {
                            denyFields: event.target.checked
                              ? [...denied, field.key]
                              : denied.filter((key) => key !== field.key),
                          })
                        }
                      />
                      {field.label}
                    </label>
                  );
                })}
            </div>
          </details>
        ))}
      <div className="mx">
        <table className="mx__t">
          <thead>
            <tr>
              <th colSpan={6}>إعدادات الموقع</th>
            </tr>
          </thead>
          <tbody>
            {AI_SETTINGS_GROUPS.map((group) => (
              <tr key={group}>
                <th scope="row">{settingsSchema[group].label.split(' (')[0]}</th>
                <td colSpan={5}>
                  <Select
                    name={'s:' + group}
                    options={SETTINGS_MODE_LABELS}
                    value={permissions.settings[group] || 'none'}
                    onChange={(value) =>
                      onChange({
                        ...permissions,
                        settings: { ...permissions.settings, [group]: value },
                      })
                    }
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <label className="switch">
        <input
          type="checkbox"
          name="ypv"
          checked={permissions.youtubePreview}
          onChange={(event) => onChange({ ...permissions, youtubePreview: event.target.checked })}
        />
        يقدر يعاين فيديو يوتيوب (من غير حفظ)
      </label>
    </>
  );
}
