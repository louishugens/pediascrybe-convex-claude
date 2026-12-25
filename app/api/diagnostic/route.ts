import { generateText } from 'ai';
import { getModelWithFallbacks, handleAIError } from '@/lib/ai';
import { isAuthenticated, fetchAuthQuery } from '@/lib/auth-server';
import { api } from '@/convex/_generated/api';

export const maxDuration = 30;

export async function POST(req: Request) {
  const authenticated = await isAuthenticated();
  if (!authenticated) {
    return new Response(JSON.stringify({ error: 'Unauthorized' }), { status: 401 });
  }

  // Clinical AI is for doctors: a parent account is refused
  const appUser = await fetchAuthQuery(api.appUsers.getCurrentAppUser);
  if (appUser?.role !== 'doctor' && appUser?.role !== 'admin') {
    return new Response(JSON.stringify({ error: 'Forbidden' }), { status: 403 });
  }

  const { messages } = await req.json();

  // Get powerful model with fallbacks (was gpt-4.1)
  const { model, providerOptions } = getModelWithFallbacks('powerful');

  try {
    const response = await generateText({
      model,
      providerOptions,
      messages,
    });

    if (!response) {
      return new Response(JSON.stringify(response), {
        status: 500,
      });
    }

    return new Response(JSON.stringify(response.text), {
      status: 200,
    });
  } catch (error) {
    return handleAIError(error);
  }
}
