import Print from "@/components/printCharts";
import { getCurrentDoctor } from "@/lib/convex-data";
import { fetchAuthQuery } from "@/lib/auth-server";
import { api } from "@/convex/_generated/api";
import { Id } from "@/convex/_generated/dataModel";
import { buildWflPrintData } from "@/lib/wfl-print-data";

type Params = Promise<{ patientId: string }>

const PrintPage = async (props: { params: Params }) => {
  const { patientId } = await props.params;
  const doctor = await getCurrentDoctor();

  if (!doctor) {
    return <div>Doctor not found</div>;
  }

  const patient = await fetchAuthQuery(api.patients.getPatientWithAppointments, {
    patientId: patientId as Id<"patients">
  });

  if (!patient) {
    return <div>Patient not found</div>;
  }

  const appointments = patient.appointments;
  const referenceData = await fetchAuthQuery(api.charts.getChartReference, {
    chartId: patient.sex === 'female' ? 'gwfh' : 'bwfh'
  });

  const measurements: { length: number; value: number }[] = [];

  appointments?.forEach((appointment: any) => {
    if (appointment.weight && appointment.height) {
      if (appointment.height >= 65 && appointment.height <= 120) {
        measurements.push({
          length: Math.round(appointment.height * 10) / 10,
          value: appointment.weight,
        });
      }
    }
  });

  const data = referenceData
    ? buildWflPrintData(referenceData, measurements, {
        start: 65,
        fallbackStep: 0.1,
        patientKey: patient.firstname ?? 'patient',
      })
    : null;

  return (
    <>
      <Print 
        type="wfl" 
        title="Weight for Length (65-120 cm)" 
        ylabel="Weight (in kg)" 
        xlabel="Length (in cm)" 
        patient={patient} 
        doctor={doctor} 
        data={data} 
        yUnit={'kg'} 
        xUnit={'cm'} 
        mesure={'length'} 
      />
    </>
  );
};

export default PrintPage;
