"use client";

import { Card, Text, TextLink } from "@/components/ui";
import { useShopInfo } from "../shop-frame";

const steps = [
  {
    title: "Reserve online",
    text: "Add phones to your cart and place the order with your name and phone number. You don't pay anything yet.",
  },
  {
    title: "We call to confirm",
    text: "We check the phones and put them aside for you, then call or message the number you gave.",
  },
  {
    title: "Collect and pay in store",
    text: "Come to the counter, give your order code, check your phone and pay. You can track the order online meanwhile.",
  },
];

export function Help() {
  const info = useShopInfo();
  const tel = info?.phone?.replace(/\s/g, "");

  return (
    <main className="mx-auto max-w-3xl space-y-12 px-4 py-10 sm:px-6">
      <section>
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">How ordering works</h1>
        <Text tone="muted" size="lg" className="mt-2">
          Order online, collect today, pay when you have the phone in your hand.
        </Text>
        <ol className="mt-8 space-y-4">
          {steps.map((step, index) => (
            <li key={step.title} className="flex gap-4 rounded-2xl border border-line bg-surface p-5 shadow-card">
              <span
                aria-hidden
                className="grid size-9 shrink-0 place-items-center rounded-full bg-brand text-base font-bold text-white"
              >
                {index + 1}
              </span>
              <div>
                <h2 className="font-semibold">{step.title}</h2>
                <Text tone="muted" className="mt-1">
                  {step.text}
                </Text>
              </div>
            </li>
          ))}
        </ol>
        <TextLink href="/shop" className="mt-6 inline-block">
          Browse phones
        </TextLink>
      </section>

      <section id="payment" className="scroll-mt-24">
        <h2 className="text-2xl font-bold tracking-tight">Paying in store</h2>
        <ul className="mt-4 grid gap-3 sm:grid-cols-3">
          {[
            ["Cash", "US dollars or riel, or both. We give change."],
            ["Card", "Visa and Mastercard at the counter."],
            ["QR", "Scan our QR code with your banking app."],
          ].map(([title, text]) => (
            <li key={title} className="rounded-2xl border border-line bg-surface p-4">
              <p className="font-semibold">{title}</p>
              <Text tone="muted" size="sm" className="mt-1">
                {text}
              </Text>
            </li>
          ))}
        </ul>
        {info && info.taxRate > 0 ? (
          <Text tone="muted" size="sm" className="mt-3">
            VAT of {info.taxRate}% is added to the price in store.
          </Text>
        ) : null}
      </section>

      <section>
        <h2 className="text-2xl font-bold tracking-tight">Questions</h2>
        <dl className="mt-4 divide-y divide-line rounded-2xl border border-line bg-surface">
          {[
            ["Do I need an account?", "No. An account just keeps your orders in one place and fills in your details."],
            ["How long do you hold my order?", "Until you collect it. If plans change, call us and we'll cancel it."],
            ["How many can I order?", "Up to 5 of each phone online. For more, call the shop."],
            ["Can I check the phone first?", "Yes. You pay only after you've seen it at the counter."],
          ].map(([question, answer]) => (
            <div key={question} className="px-5 py-4">
              <dt className="font-semibold">{question}</dt>
              <Text as="dd" tone="muted" className="mt-1">
                {answer}
              </Text>
            </div>
          ))}
        </dl>
      </section>

      <section id="contact" className="scroll-mt-24">
        <h2 className="text-2xl font-bold tracking-tight">Contact us</h2>
        <Card className="mt-4">
          <div className="space-y-3 p-5">
            <p className="text-lg font-semibold">{info?.storeName ?? "Our shop"}</p>
            {info?.address ? <p>{info.address}</p> : null}
            {tel ? (
              <a
                href={`tel:${tel}`}
                className="inline-flex h-11 items-center rounded-[10px] bg-brand px-5 font-semibold text-white hover:bg-brand-strong"
              >
                Call {info?.phone}
              </a>
            ) : (
              <Text tone="muted">Visit us at the counter during opening hours.</Text>
            )}
          </div>
        </Card>
      </section>
    </main>
  );
}
