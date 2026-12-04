import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { admin, twoFactor } from "better-auth/plugins";
import {
  polar,
  checkout,
  portal,
  usage,
  webhooks,
} from "@polar-sh/better-auth";
import { Polar } from "@polar-sh/sdk";
import { prisma } from "./prisma";
import { sendPasswordResetEmail } from "./email";

export const polarClient = new Polar({
  accessToken: process.env.POLAR_ACCESS_TOKEN,
  // Use 'sandbox' if you're using the Polar Sandbox environment
  // Remember that access tokens, products, etc. are completely separated between environments.
  // Access tokens obtained in Production are for instance not usable in the Sandbox environment.
  server: "sandbox",
});

export const auth = betterAuth({
  appName: "Ask Musawo",
  database: prismaAdapter(prisma, { provider: "mysql" }),
  baseURL: process.env.BETTER_AUTH_URL || "http://localhost:5000",
  // if you comment this out, thunder client will be able to create user, but let add origin on thunder client to test it out
  // "askmusawo://mobile" is a synthetic origin for the Flutter app — native
  // HTTP clients don't have a real browser origin, so the app sends this as
  // a static Origin header (see mobile/lib/core/api/api_client.dart) to
  // satisfy better-auth's origin-check middleware, which otherwise rejects
  // any cookie-bearing request (including the sign-in request itself, once
  // a session cookie already exists in the app's persisted cookie jar) that
  // arrives without a recognized Origin header.
  trustedOrigins: [
    process.env.FRONTEND_URL || "http://localhost:5173",
    "askmusawo://mobile",
  ],
  emailAndPassword: {
    enabled: true,
    // Forgot password: the emailed link opens the web reset page, which both
    // web and mobile users can use.
    sendResetPassword: async ({ user, token }) => {
      const frontend = process.env.FRONTEND_URL || "http://localhost:5173";
      // Not awaited, so response time doesn't reveal whether an email exists.
      void sendPasswordResetEmail(
        user.email,
        user.name,
        `${frontend}/reset-password?token=${encodeURIComponent(token)}`,
      );
    },
    resetPasswordTokenExpiresIn: 60 * 60,
    // Whoever knew the old password is signed out everywhere.
    revokeSessionsOnPasswordReset: true,
  },
  // Brute-force protection for sign-in, sign-up and 2FA codes (E23.5). On in
  // every environment (RATE_LIMIT=off only for local test runs). Traefik sets
  // X-Real-IP to the connecting address; the client can't forge it. Limits
  // are per IP, and Ugandan mobile networks share one IP across many phones,
  // so they're set to stop password guessing without locking out a network.
  advanced: {
    ipAddress: { ipAddressHeaders: ["x-real-ip"] },
  },
  rateLimit: {
    enabled: process.env.RATE_LIMIT !== "off",
    window: 60,
    max: 200,
    customRules: {
      "/sign-in/email": { window: 60, max: 20 },
      "/sign-up/email": { window: 600, max: 30 },
      "/two-factor/*": { window: 60, max: 10 },
      "/request-password-reset": { window: 600, max: 10 },
      "/reset-password": { window: 600, max: 10 },
    },
  },
  plugins: [
    // TOTP (authenticator app) only — there is no SMS/email provider wired up
    // for the OTP method yet.
    twoFactor({ issuer: "Ask Musawo" }),
    admin({
      defaultRole: "patient",
      // but we are going to work without it since will have a middleware to check permissions based on the role in the session
      adminRole: ["admin", "superadmin"],
    }),
    polar({
      client: polarClient,
      createCustomerOnSignUp: !!process.env.POLAR_ACCESS_TOKEN,
      use: [
        checkout({
          authenticatedUsersOnly: true,
        }),
        portal({
          returnUrl: `${process.env.FRONTEND_URL}/dashboard`,
        }),
        usage(),
        webhooks({
          secret: process.env.POLAR_WEBHOOK_SECRET!,
          onPayload: async ({ data, type }) => {
            // console.log("Received Polar webhook:", type, data);
            if (type === "order.paid" && data.paid) {
              const invoiceId = data.metadata?.hospitalInvoiceId;
              if (invoiceId) {
                await prisma.invoice.update({
                  where: { id: invoiceId as string },
                  data: { status: "paid" },
                });
                console.log(
                  `✅ Invoice ${invoiceId} marked as PAID via Polar!`,
                );
              }
            }
          },
        }),
      ],
    }),
  ],
  user: {
    additionalFields: {
      specialization: {
        type: "string",
        required: false, // Only for doctors
      },
      department: {
        type: "string",
        required: false,
      },
      gender: {
        type: "string",
        required: false,
      },
      bloodgroup: {
        type: "string",
        required: false,
      },
      maritalStatus: {
        type: "string",
        required: false,
      },
      medicalHistory: {
        type: "string",
        required: false,
      },
      age: {
        type: "string",
        required: false,
      },
      status: {
        type: "string",
        required: false,
        defaultValue: "active",
      },
      admissionReason: {
        type: "string",
        required: false,
      },
      assignedDoctorId: {
        type: "string",
        required: false,
      },
      assignedDoctorName: {
        type: "string",
        required: false,
      },
      assignedNurseId: {
        type: "string",
        required: false,
      },
      assignedNurseName: {
        type: "string",
        required: false,
      },
      triageReasoning: {
        type: "string",
        required: false,
      },
      bio: {
        type: "string",
        required: false,
      },
      hospitalName: {
        type: "string",
        required: false,
      },
      hospitalAddress: {
        type: "string",
        required: false,
      },
      consultationFee: {
        type: "number",
        required: false,
      },
      emergencyContactName: {
        type: "string",
        required: false,
      },
      emergencyContactPhone: {
        type: "string",
        required: false,
      },
      emergencyContactRelation: {
        type: "string",
        required: false,
      },
      qualifications: {
        type: "string",
        required: false,
      },
      yearsOfExperience: {
        type: "number",
        required: false,
      },
      treatments: {
        type: "string",
        required: false,
      },
      availabilityDays: {
        type: "string",
        required: false,
      },
      availabilityHours: {
        type: "string",
        required: false,
      },
      availableToday: {
        type: "boolean",
        required: false,
      },
      boardCertified: {
        type: "boolean",
        required: false,
      },
      phoneNumber: {
        type: "string",
        required: false,
      },
      dateOfBirth: {
        type: "string",
        required: false,
      },
      address: {
        type: "string",
        required: false,
      },
      // Doctor licence verification (E23.1). `input: false` — only the
      // verification endpoints and admins can change these, never the
      // user's own update-user call.
      doctorVerificationStatus: {
        type: "string",
        required: false,
        input: false,
      },
      licenseNumber: {
        type: "string",
        required: false,
        input: false,
      },
      verificationNote: {
        type: "string",
        required: false,
        input: false,
      },
      // Terms + Privacy Policy version last accepted (E23.2); set only by
      // POST /api/legal/accept.
      legalAcceptedVersion: {
        type: "string",
        required: false,
        input: false,
      },
      insuranceProvider: {
        type: "string",
        required: false,
      },
      insuranceMemberNo: {
        type: "string",
        required: false,
      },
    },
  },
});

// more advanced example with role-based access control using the admin plugin
// admin({
//       defaultRole: "patient",
//       // Define the authorized roles for the admin plugin
//       // This allows you to use authClient.admin.setRole() etc.
//       adminRole: ["admin", "superadmin"],

//       // Fine-grained permissions (Statements)
//       // This is helpful if you use auth.api.checkPermission() in your backend
//       roles: {
//         admin: {
//           statements: [{ resource: "all", action: "all" }]
//         },
//         doctor: {
//           statements: [
//             { resource: "patient", action: "read" },
//             { resource: "patient", action: "update" },
//             { resource: "lab_results", action: "all" },
//             { resource: "prescriptions", action: "all" }
//           ]
//         },
//         nurse: {
//           statements: [
//             { resource: "patient", action: "read" },
//             { resource: "vitals", action: "create" },
//             { resource: "lab_results", action: "read" }
//           ]
//         },
//         pharmacist: {
//           statements: [
//             { resource: "prescriptions", action: "read" },
//             { resource: "billing", action: "all" }
//           ]
//         },
//         lab_tech: {
//           statements: [
//             { resource: "lab_results", action: "create" },
//             { resource: "lab_results", action: "update" }
//           ]
//         },
//         patient: {
//           statements: [
//             { resource: "my_profile", action: "read" },
//             { resource: "my_billing", action: "read" }
//           ]
//         }
//       }
//     })
