import { NextResponse } from 'next/server';
import { getAgentSession } from '@/lib/auth';
import { getGmailClientForAdvisor, resolveGmailAdvisorKey } from '@/lib/googleWorkspace';

function extractMessageText(msg: any): string {
  const parts = msg?.payload?.parts;
  if (Array.isArray(parts)) {
    const textPart = parts.find((p: any) => p.mimeType === 'text/plain' && p.body?.data);
    if (textPart?.body?.data) {
      return Buffer.from(textPart.body.data, 'base64url').toString('utf8');
    }
    const htmlPart = parts.find((p: any) => p.mimeType === 'text/html' && p.body?.data);
    if (htmlPart?.body?.data) {
      const rawHtml = Buffer.from(htmlPart.body.data, 'base64url').toString('utf8');
      return rawHtml.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
    }
  }
  if (msg?.payload?.body?.data) {
    return Buffer.from(msg.payload.body.data, 'base64url').toString('utf8');
  }
  return msg?.snippet || '';
}

export async function GET(request: Request) {
  const session = await getAgentSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const urlObj = new URL(request.url);
    const filterEmail = urlObj.searchParams.get('email');
    const labelId = urlObj.searchParams.get('labelId');
    const qParam = urlObj.searchParams.get('q');
    const pageToken = urlObj.searchParams.get('pageToken');
    const requestedAccount = urlObj.searchParams.get('account');

    const advisorKey = resolveGmailAdvisorKey(session, requestedAccount);
    const client = await getGmailClientForAdvisor(advisorKey);

    if (!client) {
      return NextResponse.json({ error: 'No Gmail connected', advisorKey }, { status: 401 });
    }

    const { gmail, connection } = client;

    let query = '';
    if (filterEmail) {
      query = `from:${filterEmail} OR to:${filterEmail}`;
    } else if (qParam) {
      query = qParam;
    }

    const requestArgs: any = {
      userId: 'me',
      maxResults: 15,
      pageToken: pageToken || undefined,
    };
    if (query) requestArgs.q = query;
    if (labelId) requestArgs.labelIds = [labelId];
    if (!query && !labelId) requestArgs.labelIds = ['INBOX'];

    const response = await gmail.users.threads.list(requestArgs);
    const nextPageToken = response.data.nextPageToken;
    const threads = response.data.threads || [];

    const fullThreads = await Promise.all(
      threads.map(async (thread) => {
        const threadDetails = await gmail.users.threads.get({
          userId: 'me',
          id: thread.id!,
        });

        const messages = threadDetails.data.messages || [];
        const lastMessage = messages[messages.length - 1];
        const headers = lastMessage?.payload?.headers || [];
        const subject = headers.find((h) => h.name === 'Subject')?.value || 'No Subject';
        const from = headers.find((h) => h.name === 'From')?.value || 'Unknown';

        return {
          id: thread.id,
          snippet: lastMessage?.snippet,
          subject,
          from,
          date: new Date(parseInt(lastMessage?.internalDate || '0', 10)).toLocaleDateString(),
          messages: messages.map((msg) => {
            const msgHeaders = msg.payload?.headers || [];
            const msgFrom = msgHeaders.find((h) => h.name === 'From')?.value || 'Unknown';
            const msgDate = new Date(parseInt(msg.internalDate || '0', 10)).toLocaleTimeString([], {
              hour: '2-digit',
              minute: '2-digit',
            });

            return {
              id: msg.id,
              from: msgFrom,
              text: extractMessageText(msg),
              time: msgDate,
              isMine: msgFrom.toLowerCase().includes(connection.email.toLowerCase()),
            };
          }),
        };
      })
    );

    return NextResponse.json({ threads: fullThreads, nextPageToken, email: connection.email });
  } catch (error: any) {
    console.error('Gmail API Fetch Error:', error);
    return NextResponse.json({ error: error.message || 'Unable to fetch Gmail' }, { status: 500 });
  }
}
