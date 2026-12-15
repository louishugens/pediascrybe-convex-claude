/**
 * Medical Chat Workflow
 *
 * Durable workflow for medical chat operations using Vercel Workflow DevKit.
 * This workflow provides:
 * - Durable execution (no timeout limits)
 * - Automatic retries on failures
 * - Resumable streams for disconnections
 * - Step-by-step observability
 *
 * @example
 * // Start the workflow from an API route
 * const run = await start(medicalChatWorkflow, [patientId, messages]);
 * return createUIMessageStreamResponse({ stream: run.readable });
 */

import { DurableAgent } from "@workflow/ai/agent";
import { openai as workflowOpenai } from "@workflow/ai/openai";
import { getWritable } from "workflow";
import type { ModelMessage, UIMessageChunk } from "ai";
import { PRIMARY_PROVIDER, type Provider } from "@/lib/ai/providers";
import { createMedicalTools } from "./steps/tools";
import { getPatientContext } from "./steps/patient";

/**
 * Medical chat workflow function.
 *
 * This function runs as a durable workflow, meaning:
 * - Each step is persisted and can be resumed after failures
 * - No timeout limits (bypasses Vercel's 30s limit)
 * - Automatic retries on transient failures
 * - Full observability via `npx workflow web`
 *
 * @param patientId - The ID of the patient being discussed
 * @param messages - Array of model messages from the conversation
 * @returns void (streams output via writable)
 */
export async function medicalChatWorkflow(
  patientId: string,
  messages: ModelMessage[],
  patientWithAppointments: any
) {
  "use workflow";

  // Get writable stream for agent output
  // This stream is persistent and can be read at any time
  const writable = getWritable<UIMessageChunk>();

  // Step 1: Format patient context (durable step)
  // Patient data is pre-fetched in the route handler (auth context) and passed in.
  const { systemPrompt, patientData, appointments } = await getPatientContext(patientWithAppointments);

  console.log('[Workflow] Patient data loaded:', {
    patientId,
    hasAppointments: appointments?.length > 0,
    appointmentCount: appointments?.length,
    hasBirthdate: !!patientData?.birthdate,
    hasSex: !!patientData?.sex,
  });

  // Direct OpenAI model (2026-11-26): the Vercel AI Gateway refuses requests
  // for this team (402). A string model name goes through the gateway, so the
  // agent gets the Workflow SDK's direct OpenAI provider instead (it reads
  // OPENAI_API_KEY). See lib/ai/providers.ts to go back to the gateway.
  const provider = PRIMARY_PROVIDER;
  const primaryModel = 'gpt-5.6-luna';

  // Step 2: Create the medical agent with tools
  // The DurableAgent ensures all LLM calls are executed as durable steps
  // Tools marked with "use step" get automatic retries
  const agent = new DurableAgent({
    model: workflowOpenai(primaryModel),
    system: systemPrompt,
    tools: createMedicalTools({
      appointments,
      birthdate: patientData?.birthdate,
      sex: patientData?.sex,
    }),
  });

  // Step 3: Stream the response
  // This is resumable - if the client disconnects, they can reconnect
  // and continue receiving the stream from where they left off
  console.log('[Workflow] Starting agent stream with', messages.length, 'messages');

  await agent.stream({
    messages,
    writable,
  });

  console.log('[Workflow] Agent stream completed');
}
