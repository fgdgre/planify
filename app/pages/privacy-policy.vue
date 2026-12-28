<script setup lang="ts">
import { useMarketingSeo } from '@shared/lib/seo'
import { ROUTES } from '@shared/constants/routes'

useMarketingSeo({
  title: 'Privacy Policy | Planify',
  description: 'How Planify uses Google Calendar data: what is stored, what is never shared, which usage analytics we collect, and how to have your data removed.',
  path: ROUTES.PRIVACY_POLICY,
})

const isCaptchaOn = Boolean(useRuntimeConfig().public.turnstileSiteKey)
</script>

<template>
  <main class="mx-auto max-w-3xl px-6 py-16">
    <h1 class="text-3xl font-bold">Privacy Policy</h1>

    <p class="mt-6">
      Planify uses Google Calendar data only to display, sync, and manage
      calendar events for the signed-in user.
    </p>

    <p class="mt-4">
      We store only the data necessary to provide the service, such as
      connected Google account metadata, selected calendars, and synced events.
      For each event we also store who organizes it and up to 100 guests: their
      name, address and answer. You see them in the event and can find your
      events by person. Only you can see them, AI assistants cannot, and we
      never write to these people. They are deleted together with the event or
      when you disconnect the Google account.
    </p>

    <p class="mt-4">
      We do not sell user data. We do not share Google Calendar data with third
      parties, except when you ask us to send it somewhere yourself, as
      described below for Telegram and AI assistants.
    </p>

    <h2 class="mt-10 text-xl font-semibold">Telegram messages</h2>

    <p class="mt-4">
      Telegram messages are off until you connect a Telegram chat in Settings.
      After that, Planify sends messages to that chat through Telegram: a
      reminder before an event starts, news about changes such as a new or
      cancelled event, and your agenda when you ask the bot for it. Depending
      on what you choose in Settings, a message can contain the event title,
      time, location, meeting link and organizer, the name and address of the
      Google account the event belongs to, the title and first lines of a note
      linked to the event, and the address of a Google account you connect or
      disconnect. We store the identifier of the connected chat
      and your Telegram username to deliver these messages, and which
      notifications were already sent. You can disconnect in Settings or with
      the /stop command in the bot at any time, which deletes that identifier
      and stops the messages.
    </p>

    <h2 class="mt-10 text-xl font-semibold">Notifications in your browser</h2>

    <p class="mt-4">
      These are off until you turn them on in Settings. After that, Planify
      sends reminders and news about changes to that browser through the
      notification service of its maker, for example Google for Chrome. The
      text is encrypted, so that service cannot read it. It can contain the
      event title, time, location, meeting link and the name of the account.
      We store the address your browser gives us, its name such as "Chrome on
      Mac", and which notifications were already sent. This is deleted when you
      turn it off, and the address stops working when you sign out.
    </p>

    <h2 class="mt-10 text-xl font-semibold">AI assistants</h2>

    <p class="mt-4">
      No AI assistant can see your Planify data until you connect it and allow
      access yourself. After that, the assistant can read your events, your
      notes and the events they are linked to, the names and addresses of your
      connected Google accounts, and your Planify preferences. It can
      only read until you allow changes for it in Settings. Then it can also
      add, edit and delete your notes and the events you created in Planify,
      but never events from Google Calendar. Your activity log shows each
      change with the name of the assistant. What it reads goes to the company that runs
      the assistant and is handled under that company's own terms. We store
      which assistants you connected and when. You can disconnect an
      assistant in Settings at any time, which ends its access at once.
    </p>

    <h2 class="mt-10 text-xl font-semibold">Deleted and edited items</h2>

    <p class="mt-4">
      So that you can restore them, we keep a copy of deleted notes, deleted
      Planify events, cancelled events you removed and earlier versions of
      edited ones for 30 days. After that the copies are deleted. Deleting
      your Planify account deletes them at once.
    </p>

    <h2 class="mt-10 text-xl font-semibold">Usage analytics and error reports</h2>

    <p class="mt-4">
      To understand how Planify is used and to fix problems, we record usage
      events with Amplitude and error reports with Sentry. A usage event says
      which page was opened, which button or link was clicked, which site or
      campaign a visit came from, whether a request to our servers succeeded
      or failed, and basic technical details such as browser type and
      language.
    </p>

    <p class="mt-4">
      These tools set no cookies and store nothing in your browser. We never
      send them calendar events, note text, names or email addresses, and we
      ask them not to record your IP address. When you are signed in, events
      and error reports are linked to an internal account ID only.
    </p>

    <p class="mt-4">
      When you create an account with an email address, the source of your
      first visit (for example a campaign name or the site that linked to us)
      is saved with the account.
    </p>

    <template v-if="isCaptchaOn">
      <h2 class="mt-10 text-xl font-semibold">Protection from bots</h2>

      <p class="mt-4">
        The pages for signing in, signing up and resetting a password use
        Cloudflare Turnstile to tell people from bots. It runs only on those
        pages and receives your IP address and technical details of your
        browser. It does not receive your email address, password or calendar
        data.
      </p>
    </template>

    <h2 class="mt-10 text-xl font-semibold">Feedback you send us</h2>

    <p class="mt-4">
      When you send feedback from the app or answer our short check-in
      question, we store your message with your account, the page you sent it
      from, and basic technical details (app version, window size and browser
      language). We use it only to improve Planify, and we reply by email only
      if you allow it.
    </p>

    <p class="mt-4">
      When you share an idea on our home page without an account, we store only
      the text and the time. We do not know who wrote it, so please leave out
      personal details.
    </p>

    <p class="mt-4">
      If you want your data removed, contact:
      ddemin20052016@gmail.com
    </p>
  </main>
</template>
