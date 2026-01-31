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
        <h1 class="text-3xl font-bold text-white text-center">Privacy Policy</h1>
        <p class="text-white/70 text-center mt-2">Last updated: January 2026</p>
      </div>
    </div>

    <!-- Content -->
    <div class="container mx-auto px-4 py-8">
      <div class="max-w-4xl mx-auto bg-white dark:bg-darkmode-600 rounded-lg shadow-md p-8">
        <section class="mb-8">
          <h2 class="text-xl font-semibold mb-4 text-slate-800 dark:text-slate-200">1. Introduction</h2>
          <p class="text-slate-600 dark:text-slate-400 leading-relaxed">
            CetakNow ("we", "our", or "us") is committed to protecting your privacy. This Privacy Policy explains how we collect, use, disclose, and safeguard your information when you use our printing business management platform.
          </p>
        </section>

        <section class="mb-8">
          <h2 class="text-xl font-semibold mb-4 text-slate-800 dark:text-slate-200">2. Information We Collect</h2>
          <p class="text-slate-600 dark:text-slate-400 leading-relaxed mb-4">
            We collect information that you provide directly to us, including:
          </p>
          <ul class="list-disc list-inside text-slate-600 dark:text-slate-400 space-y-2">
            <li><strong>Account Information:</strong> Name, email address, password, and profile details</li>
            <li><strong>Business Information:</strong> Company name, address, phone number, and business details</li>
            <li><strong>Customer Data:</strong> Information about your customers that you input into the system</li>
            <li><strong>Transaction Data:</strong> Quotations, invoices, purchase orders, receipts, and delivery orders</li>
            <li><strong>Product Information:</strong> Details about products and services you offer</li>
            <li><strong>Usage Data:</strong> Information about how you interact with our Service</li>
          </ul>
        </section>

        <section class="mb-8">
          <h2 class="text-xl font-semibold mb-4 text-slate-800 dark:text-slate-200">3. How We Use Your Information</h2>
          <p class="text-slate-600 dark:text-slate-400 leading-relaxed mb-4">
            We use the information we collect to:
          </p>
          <ul class="list-disc list-inside text-slate-600 dark:text-slate-400 space-y-2">
            <li>Provide, maintain, and improve our Service</li>
            <li>Process transactions and send related information</li>
            <li>Send technical notices, updates, and support messages</li>
            <li>Respond to your comments, questions, and requests</li>
            <li>Monitor and analyze trends, usage, and activities</li>
            <li>Detect, investigate, and prevent fraudulent transactions and abuse</li>
            <li>Personalize and improve your experience</li>
          </ul>
        </section>

        <section class="mb-8">
          <h2 class="text-xl font-semibold mb-4 text-slate-800 dark:text-slate-200">4. Data Storage and Security</h2>
          <p class="text-slate-600 dark:text-slate-400 leading-relaxed">
            We implement appropriate technical and organizational security measures to protect your personal information against unauthorized access, alteration, disclosure, or destruction. Your data is stored on secure servers and we use encryption to protect sensitive information transmitted online.
          </p>
        </section>

        <section class="mb-8">
          <h2 class="text-xl font-semibold mb-4 text-slate-800 dark:text-slate-200">5. Data Sharing and Disclosure</h2>
          <p class="text-slate-600 dark:text-slate-400 leading-relaxed mb-4">
            We do not sell, trade, or rent your personal information to third parties. We may share your information only in the following circumstances:
          </p>
          <ul class="list-disc list-inside text-slate-600 dark:text-slate-400 space-y-2">
            <li>With your consent or at your direction</li>
            <li>With service providers who assist in our operations</li>
            <li>To comply with legal obligations</li>
            <li>To protect our rights, privacy, safety, or property</li>
            <li>In connection with a merger, acquisition, or sale of assets</li>
          </ul>
        </section>

        <section class="mb-8">
          <h2 class="text-xl font-semibold mb-4 text-slate-800 dark:text-slate-200">6. Your Rights</h2>
          <p class="text-slate-600 dark:text-slate-400 leading-relaxed mb-4">
            You have the right to:
          </p>
          <ul class="list-disc list-inside text-slate-600 dark:text-slate-400 space-y-2">
            <li>Access and receive a copy of your personal data</li>
            <li>Rectify or update your personal information</li>
            <li>Request deletion of your personal data</li>
            <li>Object to or restrict processing of your data</li>
            <li>Data portability</li>
            <li>Withdraw consent at any time</li>
          </ul>
        </section>

        <section class="mb-8">
          <h2 class="text-xl font-semibold mb-4 text-slate-800 dark:text-slate-200">7. Cookies and Tracking</h2>
          <p class="text-slate-600 dark:text-slate-400 leading-relaxed">
            We use cookies and similar tracking technologies to track activity on our Service and hold certain information. Cookies are files with a small amount of data that may include an anonymous unique identifier. You can instruct your browser to refuse all cookies or to indicate when a cookie is being sent.
          </p>
        </section>

        <section class="mb-8">
          <h2 class="text-xl font-semibold mb-4 text-slate-800 dark:text-slate-200">8. Data Retention</h2>
          <p class="text-slate-600 dark:text-slate-400 leading-relaxed">
            We retain your personal information for as long as your account is active or as needed to provide you services. We will retain and use your information as necessary to comply with our legal obligations, resolve disputes, and enforce our agreements.
          </p>
        </section>

        <section class="mb-8">
          <h2 class="text-xl font-semibold mb-4 text-slate-800 dark:text-slate-200">9. Children's Privacy</h2>
          <p class="text-slate-600 dark:text-slate-400 leading-relaxed">
            Our Service is not intended for use by children under the age of 18. We do not knowingly collect personal information from children under 18. If we become aware that we have collected personal information from a child under 18, we will take steps to delete such information.
          </p>
        </section>

        <section class="mb-8">
          <h2 class="text-xl font-semibold mb-4 text-slate-800 dark:text-slate-200">10. Changes to This Policy</h2>
          <p class="text-slate-600 dark:text-slate-400 leading-relaxed">
            We may update this Privacy Policy from time to time. We will notify you of any changes by posting the new Privacy Policy on this page and updating the "Last updated" date. You are advised to review this Privacy Policy periodically for any changes.
          </p>
        </section>

        <section class="mb-8">
          <h2 class="text-xl font-semibold mb-4 text-slate-800 dark:text-slate-200">11. Contact Us</h2>
          <p class="text-slate-600 dark:text-slate-400 leading-relaxed">
            If you have any questions about this Privacy Policy or our data practices, please contact us at privacy@cetaknow.com.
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
