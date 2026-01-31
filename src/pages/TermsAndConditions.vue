<script setup lang="ts">
import { useRouter } from "vue-router";
import Button from "@/components/Base/Button";
import logoUrl from "@/assets/images/logo.svg";

const router = useRouter();

const goBack = () => {
  router.back();
};
</script>

<template>
  <div class="min-h-screen bg-slate-100 dark:bg-darkmode-800">
    <!-- Header -->
    <div class="bg-primary py-8">
      <div class="container mx-auto px-4">
        <a href="/" class="flex items-center justify-center mb-4">
          <img alt="CetakNow Logo" class="h-8" :src="logoUrl" />
        </a>
        <h1 class="text-3xl font-bold text-white text-center">Terms and Conditions</h1>
        <p class="text-white/70 text-center mt-2">Last updated: January 2026</p>
      </div>
    </div>

    <!-- Content -->
    <div class="container mx-auto px-4 py-8">
      <div class="max-w-4xl mx-auto bg-white dark:bg-darkmode-600 rounded-lg shadow-md p-8">
        <section class="mb-8">
          <h2 class="text-xl font-semibold mb-4 text-slate-800 dark:text-slate-200">1. Acceptance of Terms</h2>
          <p class="text-slate-600 dark:text-slate-400 leading-relaxed">
            By accessing and using CetakNow ("the Service"), you accept and agree to be bound by the terms and provisions of this agreement. If you do not agree to abide by these terms, please do not use this Service.
          </p>
        </section>

        <section class="mb-8">
          <h2 class="text-xl font-semibold mb-4 text-slate-800 dark:text-slate-200">2. Description of Service</h2>
          <p class="text-slate-600 dark:text-slate-400 leading-relaxed">
            CetakNow is a printing business management platform that provides tools for managing customers, products, quotations, invoices, purchase orders, receipts, and delivery orders. The Service is designed to help printing businesses streamline their operations and improve efficiency.
          </p>
        </section>

        <section class="mb-8">
          <h2 class="text-xl font-semibold mb-4 text-slate-800 dark:text-slate-200">3. User Accounts</h2>
          <p class="text-slate-600 dark:text-slate-400 leading-relaxed mb-4">
            To use certain features of the Service, you must register for an account. When you register, you agree to:
          </p>
          <ul class="list-disc list-inside text-slate-600 dark:text-slate-400 space-y-2">
            <li>Provide accurate, current, and complete information</li>
            <li>Maintain and promptly update your account information</li>
            <li>Maintain the security of your password and account</li>
            <li>Accept responsibility for all activities that occur under your account</li>
            <li>Notify us immediately of any unauthorized use of your account</li>
          </ul>
        </section>

        <section class="mb-8">
          <h2 class="text-xl font-semibold mb-4 text-slate-800 dark:text-slate-200">4. Acceptable Use</h2>
          <p class="text-slate-600 dark:text-slate-400 leading-relaxed mb-4">
            You agree not to use the Service to:
          </p>
          <ul class="list-disc list-inside text-slate-600 dark:text-slate-400 space-y-2">
            <li>Violate any applicable laws or regulations</li>
            <li>Infringe upon the rights of others</li>
            <li>Transmit any harmful, threatening, or offensive content</li>
            <li>Attempt to gain unauthorized access to any part of the Service</li>
            <li>Interfere with or disrupt the Service or servers</li>
            <li>Use the Service for any fraudulent or illegal purpose</li>
          </ul>
        </section>

        <section class="mb-8">
          <h2 class="text-xl font-semibold mb-4 text-slate-800 dark:text-slate-200">5. Intellectual Property</h2>
          <p class="text-slate-600 dark:text-slate-400 leading-relaxed">
            The Service and its original content, features, and functionality are owned by CetakNow and are protected by international copyright, trademark, patent, trade secret, and other intellectual property laws. You may not copy, modify, distribute, sell, or lease any part of our Service without prior written consent.
          </p>
        </section>

        <section class="mb-8">
          <h2 class="text-xl font-semibold mb-4 text-slate-800 dark:text-slate-200">6. Data and Privacy</h2>
          <p class="text-slate-600 dark:text-slate-400 leading-relaxed">
            Your use of the Service is also governed by our Privacy Policy. By using the Service, you consent to the collection and use of information as described in our Privacy Policy. You retain ownership of all data you input into the Service.
          </p>
        </section>

        <section class="mb-8">
          <h2 class="text-xl font-semibold mb-4 text-slate-800 dark:text-slate-200">7. Service Availability</h2>
          <p class="text-slate-600 dark:text-slate-400 leading-relaxed">
            We strive to provide continuous access to the Service, but we do not guarantee that the Service will be available at all times. We may suspend or discontinue the Service at any time without notice. We are not liable for any interruption or discontinuation of the Service.
          </p>
        </section>

        <section class="mb-8">
          <h2 class="text-xl font-semibold mb-4 text-slate-800 dark:text-slate-200">8. Limitation of Liability</h2>
          <p class="text-slate-600 dark:text-slate-400 leading-relaxed">
            To the maximum extent permitted by law, CetakNow shall not be liable for any indirect, incidental, special, consequential, or punitive damages, or any loss of profits or revenues, whether incurred directly or indirectly, or any loss of data, use, goodwill, or other intangible losses.
          </p>
        </section>

        <section class="mb-8">
          <h2 class="text-xl font-semibold mb-4 text-slate-800 dark:text-slate-200">9. Changes to Terms</h2>
          <p class="text-slate-600 dark:text-slate-400 leading-relaxed">
            We reserve the right to modify these terms at any time. We will notify users of any material changes by posting the new terms on this page. Your continued use of the Service after any changes constitutes acceptance of the new terms.
          </p>
        </section>

        <section class="mb-8">
          <h2 class="text-xl font-semibold mb-4 text-slate-800 dark:text-slate-200">10. Contact Us</h2>
          <p class="text-slate-600 dark:text-slate-400 leading-relaxed">
            If you have any questions about these Terms and Conditions, please contact us at support@cetaknow.com.
          </p>
        </section>

        <div class="mt-8 pt-8 border-t border-slate-200 dark:border-darkmode-400">
          <Button variant="primary" @click="goBack">
            Go Back
          </Button>
        </div>
      </div>
    </div>
  </div>
</template>
