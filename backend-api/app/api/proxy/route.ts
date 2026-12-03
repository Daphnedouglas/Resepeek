import { NextResponse } from 'next/server';

export async function GET(request: Request) {
  // 1. Get the locked TikTok URL from the query string
  const { searchParams } = new URL(request.url);
  const targetUrl = searchParams.get('url');

  if (!targetUrl) {
    return new Response('No video URL provided', { status: 400 });
  }

  try {
    // 2. Fetch the video using the backend's authorized connection
    const videoResponse = await fetch(targetUrl, {
      headers: {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
        "Referer": "https://www.tiktok.com/"
      }
    });

    // 3. Pipe the raw video data directly back to the mobile app
    return new Response(videoResponse.body, {
      headers: {
        'Content-Type': 'video/mp4',
        'Accept-Ranges': 'bytes',
        'Access-Control-Allow-Origin': '*', // Allows your phone to read it
      },
    });
  } catch (error) {
    console.error("Proxy Error:", error);
    return new Response('Failed to stream video', { status: 500 });
  }
}