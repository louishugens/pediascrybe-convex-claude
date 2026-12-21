'use client'
import React, { useState } from 'react'
import { useTranslations } from 'next-intl'
import { Button } from './ui/button'
import { Input } from './ui/input'
import { Label } from './ui/label'
import { addService } from '@/app/actions'
import { Plus, Loader2 } from 'lucide-react'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "./ui/dialog"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "./ui/select"
import { toast } from 'sonner'

interface AddServiceFormProps {
  className?: string
}

export function AddServiceForm({ className }: AddServiceFormProps) {
  const t = useTranslations('billing.services')
  const tCommon = useTranslations('common')
  const [open, setOpen] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [formData, setFormData] = useState({
    name: '',
    price: '',
    currency: 'USD',
    type: 'clinical'
  })

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setIsSubmitting(true)
    
    try {
      const price = parseFloat(formData.price)
      if (isNaN(price) || price <= 0) {
        toast.error(t('invalidPrice'))
        setIsSubmitting(false)
        return
      }

      const res = await addService({
        name: formData.name,
        price: price,
        currency: formData.currency,
        type: formData.type as 'clinical' | 'documentation'
      })

      if (res.success) {
        toast.success(t('added'))
        setFormData({ name: '', price: '', currency: 'USD', type: 'clinical' as 'clinical' | 'documentation' })
        setOpen(false)
      } else {
        toast.error(t('addFailed'))
      }
    } catch (error) {
      console.error('Failed to add service:', error)
      toast.error(t('addFailed'))
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button className={className}>
          <Plus className="h-4 w-4 mr-2" />
          {t('add')}
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle>{t('addTitle')}</DialogTitle>
          <DialogDescription>
            {t('addDescription')}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4 mt-4">
          <div className="space-y-2">
            <Label htmlFor="name">{t('name')}</Label>
            <Input
              id="name"
              placeholder={t('namePlaceholder')}
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              required
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="type">{t('type')}</Label>
            <Select
              value={formData.type}
              onValueChange={(value) => setFormData({ ...formData, type: value as 'clinical' | 'documentation' })}
            >
              <SelectTrigger id="type">
                <SelectValue placeholder={t('typePlaceholder')} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="clinical">{t('clinical')}</SelectItem>
                <SelectItem value="documentation">{t('documentation')}</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="price">{t('price')}</Label>
            <Input
              id="price"
              type="number"
              step="0.01"
              min="0"
              placeholder="0.00"
              value={formData.price}
              onChange={(e) => setFormData({ ...formData, price: e.target.value })}
              required
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="currency">{t('currency')}</Label>
            <Select
              value={formData.currency}
              onValueChange={(value) => setFormData({ ...formData, currency: value })}
            >
              <SelectTrigger id="currency">
                <SelectValue placeholder={t('currencyPlaceholder')} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="HTG">HTG (G)</SelectItem>
                <SelectItem value="USD">USD ($)</SelectItem>
                <SelectItem value="EUR">EUR (€)</SelectItem>
                <SelectItem value="GBP">GBP (£)</SelectItem>
                <SelectItem value="MAD">MAD (د.م.)</SelectItem>
                <SelectItem value="TND">TND (د.ت)</SelectItem>
                <SelectItem value="DZD">DZD (د.ج)</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="flex justify-end gap-2">
            <Button 
              type="button" 
              variant="outline" 
              onClick={() => setOpen(false)}
              disabled={isSubmitting}
            >
              {tCommon('cancel')}
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  {t('adding')}
                </>
              ) : (
                t('add')
              )}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}

