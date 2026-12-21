'use client';

import { motion, AnimatePresence } from 'motion/react';
import { useTranslations } from 'next-intl';
import { useLocaleFormat } from '@/hooks/use-locale-format';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import Link from 'next/link';
import { Pencil, Trash2, User, Heart, Phone } from 'lucide-react';
import DeletePatientButton from './deletePatientButton';
import { Id } from '@/convex/_generated/dataModel';

interface Patient {
  _id: string;
  firstname?: string;
  lastname?: string;
  birthdate?: number;
  birthWeight?: number;
  sex?: string;
  allergies?: string;
  bloodtype?: string;
  phone?: string;
  email?: string;
  mothername?: string;
  religion?: string;
  electrophoresis?: string;
  history?: string;
}

interface DemographicsDialogProps {
  patient: Patient;
  patientId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const containerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.05,
      delayChildren: 0.1,
    },
  },
};

const itemVariants = {
  hidden: { opacity: 0, y: 10 },
  visible: { opacity: 1, y: 0 },
};

export default function DemographicsDialog({ 
  patient, 
  patientId, 
  open, 
  onOpenChange 
}: DemographicsDialogProps) {
  const t = useTranslations('patients.demographics');
  const tSex = useTranslations('patients.sex');
  const { formatDate, number } = useLocaleFormat();
  const sexLabel = patient.sex === 'male' || patient.sex === 'female' ? tSex(patient.sex) : patient.sex;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-xl">
            {patient.firstname} {patient.lastname}
          </DialogTitle>
          <DialogDescription>
            {t('description')}
          </DialogDescription>
        </DialogHeader>

        <AnimatePresence mode="wait">
          {open && (
            <motion.div
              variants={containerVariants}
              initial="hidden"
              animate="visible"
              exit="hidden"
              className="space-y-6 py-4"
            >
              {/* Personal Information */}
              <motion.div variants={itemVariants}>
                <div className="flex items-center gap-2 mb-3">
                  <User className="h-4 w-4 text-primary" />
                  <h4 className="font-semibold text-sm uppercase tracking-wide text-muted-foreground">
                    {t('personal')}
                  </h4>
                </div>
                <div className="grid grid-cols-2 gap-4 pl-6">
                  <InfoItem label={t('birthDate')} value={patient.birthdate ? formatDate(patient.birthdate, 'PPP') : undefined} />
                  <InfoItem label={t('sex')} value={sexLabel} />
                  <InfoItem label={t('motherName')} value={patient.mothername} />
                  <InfoItem label={t('religion')} value={patient.religion} />
                </div>
              </motion.div>

              <Separator />

              {/* Medical Information */}
              <motion.div variants={itemVariants}>
                <div className="flex items-center gap-2 mb-3">
                  <Heart className="h-4 w-4 text-primary" />
                  <h4 className="font-semibold text-sm uppercase tracking-wide text-muted-foreground">
                    {t('medical')}
                  </h4>
                </div>
                <div className="grid grid-cols-2 gap-4 pl-6">
                  <InfoItem label={t('birthWeight')} value={typeof patient.birthWeight === "number" ? `${number(patient.birthWeight / 1000, { maximumFractionDigits: 2 })} kg` : undefined} />
                  <InfoItem label={t('bloodType')} value={patient.bloodtype} />
                  <InfoItem label={t('electrophoresis')} value={patient.electrophoresis} />
                  <div className="col-span-2">
                    <InfoItem label={t('allergies')} value={patient.allergies} />
                  </div>
                  <div className="col-span-2">
                    <InfoItem label={t('medicalHistory')} value={patient.history} />
                  </div>
                </div>
              </motion.div>

              <Separator />

              {/* Contact Information */}
              <motion.div variants={itemVariants}>
                <div className="flex items-center gap-2 mb-3">
                  <Phone className="h-4 w-4 text-primary" />
                  <h4 className="font-semibold text-sm uppercase tracking-wide text-muted-foreground">
                    {t('contact')}
                  </h4>
                </div>
                <div className="grid grid-cols-2 gap-4 pl-6">
                  <InfoItem label={t('phone')} value={patient.phone} />
                  <InfoItem label={t('email')} value={patient.email} />
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        <DialogFooter className="flex-row gap-2 sm:gap-2">
          <Button variant="outline" asChild onClick={() => onOpenChange(false)}>
            <Link href={`/user/patients/${patientId}/edit-patient`}>
              <Pencil className="h-4 w-4 mr-2" />
              {t('editPatient')}
            </Link>
          </Button>
          <DeletePatientButton patientId={patientId as Id<"patients">} />
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function InfoItem({ label, value }: { label: string; value?: string }) {
  return (
    <div>
      <p className="text-xs font-medium text-muted-foreground mb-1">{label}</p>
      <p className="text-sm text-foreground">{value || '-'}</p>
    </div>
  );
}
