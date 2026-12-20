/*
Copyright (C) 2023-2026 QuantumNous

This program is free software: you can redistribute it and/or modify
it under the terms of the GNU Affero General Public License as
published by the Free Software Foundation, either version 3 of the
License, or (at your option) any later version.

This program is distributed in the hope that it will be useful,
but WITHOUT ANY WARRANTY; without even the implied warranty of
MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the
GNU Affero General Public License for more details.

You should have received a copy of the GNU Affero General Public License
along with this program. If not, see <https://www.gnu.org/licenses/>.

For commercial licensing, please contact support@quantumnous.com
*/
import { zodResolver } from '@hookform/resolvers/zod'
import { Plus, Save } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import * as z from 'zod'

import { ConfirmDialog } from '@/components/confirm-dialog'
import { StaticDataTable } from '@/components/data-table/static/static-data-table'
import { StaticRowActions } from '@/components/data-table/static/static-row-actions'
import { DateTimePicker } from '@/components/datetime-picker'
import { Dialog } from '@/components/dialog'
import {
  parseGlobalNotifications,
  type GlobalNotification,
} from '@/components/global-notifications/lib'
import { StatusBadge } from '@/components/status-badge'
import { Button } from '@/components/ui/button'
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import dayjs from '@/lib/dayjs'
import { handleServerError } from '@/lib/handle-server-error'

import { SettingsSwitchField } from '../components/settings-form-layout'
import { SettingsSection } from '../components/settings-section'
import { useUpdateOption } from '../hooks/use-update-option'

type GlobalNotificationsSectionProps = {
  enabled: boolean
  data: string
}

const MAX_NOTIFICATIONS = 20
const FORM_ID = 'global-notification-form'

const typeOptions = [
  { value: 'default', labelKey: 'Default', badgeVariant: 'neutral' },
  { value: 'ongoing', labelKey: 'Ongoing', badgeVariant: 'info' },
  { value: 'success', labelKey: 'Success', badgeVariant: 'success' },
  { value: 'warning', labelKey: 'Warning', badgeVariant: 'warning' },
  { value: 'error', labelKey: 'Error', badgeVariant: 'danger' },
] as const

const displayOptions = [
  { value: 'banner', labelKey: 'Floating banner' },
  { value: 'popup', labelKey: 'Popup dialog' },
] as const

const notificationSchema = z
  .object({
    title: z.string().max(100, 'Title must be at most 100 characters'),
    content: z
      .string()
      .trim()
      .min(1, 'Content is required')
      .max(500, 'Content must be less than 500 characters'),
    type: z.enum(['default', 'ongoing', 'success', 'warning', 'error']),
    display: z.enum(['banner', 'popup']),
    startAt: z.string(),
    endAt: z.string(),
  })
  .refine(
    (values) =>
      !values.startAt ||
      !values.endAt ||
      new Date(values.endAt).getTime() > new Date(values.startAt).getTime(),
    { path: ['endAt'], message: 'The end time must be after the start time' }
  )

type NotificationFormValues = z.infer<typeof notificationSchema>

const emptyForm: NotificationFormValues = {
  title: '',
  content: '',
  type: 'default',
  display: 'banner',
  startAt: '',
  endAt: '',
}

function formatWindowTime(value: string | undefined): string {
  return value ? dayjs(value).format('YYYY-MM-DD HH:mm') : ''
}

export function GlobalNotificationsSection(
  props: GlobalNotificationsSectionProps
) {
  const { t } = useTranslation()
  const updateOption = useUpdateOption()
  const [notifications, setNotifications] = useState<GlobalNotification[]>([])
  const [isEnabled, setIsEnabled] = useState(props.enabled)
  const [hasChanges, setHasChanges] = useState(false)
  const [showDialog, setShowDialog] = useState(false)
  const [editing, setEditing] = useState<GlobalNotification | null>(null)
  const [deleting, setDeleting] = useState<GlobalNotification | null>(null)

  const form = useForm<NotificationFormValues>({
    resolver: zodResolver(notificationSchema),
    defaultValues: emptyForm,
  })

  useEffect(() => {
    setNotifications(parseGlobalNotifications(props.data))
    setHasChanges(false)
  }, [props.data])

  useEffect(() => {
    setIsEnabled(props.enabled)
  }, [props.enabled])

  const handleToggleEnabled = async (checked: boolean) => {
    try {
      await updateOption.mutateAsync({
        key: 'console_setting.global_notifications_enabled',
        value: checked,
      })
      setIsEnabled(checked)
      toast.success(t('Setting saved'))
    } catch (error) {
      handleServerError(error, t('Failed to update setting'))
    }
  }

  const handleAdd = () => {
    setEditing(null)
    form.reset(emptyForm)
    setShowDialog(true)
  }

  const handleEdit = (notification: GlobalNotification) => {
    setEditing(notification)
    form.reset({
      title: notification.title ?? '',
      content: notification.content,
      type: notification.type,
      display: notification.display,
      startAt: notification.startAt ?? '',
      endAt: notification.endAt ?? '',
    })
    setShowDialog(true)
  }

  const handleSubmitForm = (values: NotificationFormValues) => {
    const fields = {
      title: values.title.trim() || undefined,
      content: values.content,
      type: values.type,
      display: values.display,
      startAt: values.startAt || undefined,
      endAt: values.endAt || undefined,
    }
    if (editing) {
      setNotifications((previous) =>
        previous.map((item) =>
          item.id === editing.id ? { id: item.id, ...fields } : item
        )
      )
    } else {
      const id = Math.max(...notifications.map((item) => item.id), 0) + 1
      setNotifications((previous) => [...previous, { id, ...fields }])
    }
    setHasChanges(true)
    setShowDialog(false)
    toast.success(
      t('Notification list changed. Click "Save Settings" to apply.')
    )
  }

  const confirmDelete = () => {
    if (!deleting) return
    setNotifications((previous) =>
      previous.filter((item) => item.id !== deleting.id)
    )
    setHasChanges(true)
    setDeleting(null)
    toast.success(
      t('Notification list changed. Click "Save Settings" to apply.')
    )
  }

  const handleSaveAll = async () => {
    try {
      await updateOption.mutateAsync({
        key: 'console_setting.global_notifications',
        value: JSON.stringify(notifications),
      })
      setHasChanges(false)
      toast.success(t('Global notifications saved'))
    } catch (error) {
      handleServerError(error, t('Failed to save global notifications'))
    }
  }

  return (
    <SettingsSection title={t('Global Notifications')}>
      <div className='space-y-4'>
        <p className='text-muted-foreground text-sm'>
          {t(
            'Shown to every visitor on every page until they dismiss it. A dismissed notification is shown again after its text changes.'
          )}
        </p>
        <div className='flex flex-wrap items-center justify-between gap-2'>
          <div className='flex flex-wrap items-center gap-2'>
            <Button
              onClick={handleAdd}
              size='sm'
              disabled={notifications.length >= MAX_NOTIFICATIONS}
            >
              <Plus className='mr-2 h-4 w-4' aria-hidden='true' />
              {t('Add Notification')}
            </Button>
            <Button
              onClick={handleSaveAll}
              size='sm'
              variant='secondary'
              disabled={!hasChanges || updateOption.isPending}
            >
              <Save className='mr-2 h-4 w-4' aria-hidden='true' />
              {updateOption.isPending ? t('Saving...') : t('Save Settings')}
            </Button>
          </div>
          <SettingsSwitchField
            checked={isEnabled}
            onCheckedChange={handleToggleEnabled}
            label={t('Enabled')}
            className='py-0'
          />
        </div>

        <StaticDataTable
          data={notifications}
          getRowKey={(notification) => notification.id}
          emptyContent={t(
            'No global notifications yet. Click "Add Notification" to create one.'
          )}
          columns={[
            {
              id: 'content',
              header: t('Content'),
              cellClassName: 'max-w-xs',
              cell: (notification) => (
                <div className='flex min-w-0 flex-col gap-1'>
                  {notification.title ? (
                    <span className='truncate text-sm font-medium'>
                      {notification.title}
                    </span>
                  ) : null}
                  <span className='text-muted-foreground truncate text-sm'>
                    {notification.content}
                  </span>
                </div>
              ),
            },
            {
              id: 'type',
              header: t('Type'),
              cell: (notification) => {
                const option = typeOptions.find(
                  (item) => item.value === notification.type
                )
                return (
                  <StatusBadge
                    label={t(option?.labelKey ?? 'Default')}
                    variant={option?.badgeVariant ?? 'neutral'}
                    copyable={false}
                  />
                )
              },
            },
            {
              id: 'display',
              header: t('Display'),
              cell: (notification) =>
                t(
                  displayOptions.find(
                    (item) => item.value === notification.display
                  )?.labelKey ?? 'Floating banner'
                ),
            },
            {
              id: 'window',
              header: t('Display period'),
              cellClassName: 'text-muted-foreground text-sm whitespace-nowrap',
              cell: (notification) => {
                if (!notification.startAt && !notification.endAt) {
                  return t('Always')
                }
                return `${formatWindowTime(notification.startAt) || t('Now')} – ${formatWindowTime(notification.endAt) || t('No end')}`
              },
            },
            {
              id: 'actions',
              header: t('Actions'),
              cell: (notification) => (
                <StaticRowActions
                  editLabel={t('Edit')}
                  deleteLabel={t('Delete')}
                  menuLabel={t('Open menu')}
                  onEdit={() => handleEdit(notification)}
                  onDelete={() => setDeleting(notification)}
                />
              ),
            },
          ]}
        />
      </div>

      <Dialog
        open={showDialog}
        onOpenChange={setShowDialog}
        title={editing ? t('Edit Notification') : t('Add Notification')}
        description={t(
          'A banner floats above the page; a popup must be acknowledged.'
        )}
        contentClassName='max-w-2xl'
        contentHeight='auto'
        bodyClassName='space-y-4'
        footer={
          <>
            <Button
              type='button'
              variant='outline'
              onClick={() => setShowDialog(false)}
            >
              {t('Cancel')}
            </Button>
            <Button type='submit' form={FORM_ID}>
              {editing ? t('Update') : t('Add')}
            </Button>
          </>
        }
      >
        <Form {...form}>
          <form
            id={FORM_ID}
            onSubmit={form.handleSubmit(handleSubmitForm)}
            className='space-y-4'
          >
            <FormField
              control={form.control}
              name='title'
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t('Title (Optional)')}</FormLabel>
                  <FormControl>
                    <Input {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name='content'
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t('Content')}</FormLabel>
                  <FormControl>
                    <Textarea rows={4} {...field} />
                  </FormControl>
                  <FormDescription>
                    {t('Maximum 500 characters. Supports Markdown and HTML.')}
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />
            <div className='grid gap-4 sm:grid-cols-2'>
              <FormField
                control={form.control}
                name='type'
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t('Type')}</FormLabel>
                    <Select
                      items={typeOptions.map((option) => ({
                        value: option.value,
                        label: t(option.labelKey),
                      }))}
                      onValueChange={field.onChange}
                      value={field.value}
                    >
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent alignItemWithTrigger={false}>
                        <SelectGroup>
                          {typeOptions.map((option) => (
                            <SelectItem key={option.value} value={option.value}>
                              {t(option.labelKey)}
                            </SelectItem>
                          ))}
                        </SelectGroup>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name='display'
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t('Display')}</FormLabel>
                    <Select
                      items={displayOptions.map((option) => ({
                        value: option.value,
                        label: t(option.labelKey),
                      }))}
                      onValueChange={field.onChange}
                      value={field.value}
                    >
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent alignItemWithTrigger={false}>
                        <SelectGroup>
                          {displayOptions.map((option) => (
                            <SelectItem key={option.value} value={option.value}>
                              {t(option.labelKey)}
                            </SelectItem>
                          ))}
                        </SelectGroup>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name='startAt'
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t('Start time (Optional)')}</FormLabel>
                    <FormControl>
                      <DateTimePicker
                        value={field.value ? new Date(field.value) : undefined}
                        onChange={(date) =>
                          field.onChange(date ? date.toISOString() : '')
                        }
                        placeholder={t('Shown immediately')}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name='endAt'
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t('End time (Optional)')}</FormLabel>
                    <FormControl>
                      <DateTimePicker
                        value={field.value ? new Date(field.value) : undefined}
                        onChange={(date) =>
                          field.onChange(date ? date.toISOString() : '')
                        }
                        placeholder={t('Shown until removed')}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
          </form>
        </Form>
      </Dialog>

      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(open) => {
          if (!open) setDeleting(null)
        }}
        title={t('Are you sure?')}
        desc={t('This notification will be removed from the list.')}
        confirmText={t('Delete')}
        destructive
        handleConfirm={confirmDelete}
      />
    </SettingsSection>
  )
}
