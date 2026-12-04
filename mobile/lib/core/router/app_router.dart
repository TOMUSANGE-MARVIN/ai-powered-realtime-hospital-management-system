import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../features/appointments/data/booking_draft.dart';
import '../../features/appointments/presentation/book_appointment_screen.dart';
import '../../features/appointments/presentation/my_appointments_screen.dart';
import '../../features/auth/presentation/forgot_password_screen.dart';
import '../../features/auth/presentation/login_screen.dart';
import '../../features/auth/presentation/register_screen.dart';
import '../../features/auth/presentation/splash_screen.dart';
import '../../features/auth/presentation/welcome_screen.dart';
import '../../features/auth/state/auth_controller.dart';
import '../../features/auth/state/onboarding_controller.dart';
import '../../features/calls/presentation/calls_screen.dart';
import '../../features/chat/data/chat_args.dart';
import '../../features/chat/presentation/chat_list_screen.dart';
import '../../features/chat/presentation/chat_screen.dart';
import '../../features/chat/presentation/new_chat_screen.dart';
import '../../features/doctor/presentation/doctor_appointments_screen.dart';
import '../../features/doctor/presentation/doctor_dashboard_screen.dart';
import '../../features/doctor/presentation/doctor_earnings_screen.dart';
import '../../features/doctor/presentation/doctor_home_shell.dart';
import '../../features/doctor/presentation/doctor_reviews_screen.dart';
import '../../features/doctor/presentation/new_prescription_screen.dart';
import '../../features/doctors/presentation/ai_symptom_search_screen.dart';
import '../../features/doctors/presentation/all_categories_screen.dart';
import '../../features/doctors/presentation/doctor_detail_screen.dart';
import '../../features/doctors/presentation/doctors_list_screen.dart';
import '../../features/home/presentation/home_shell.dart';
import '../../features/home/presentation/patient_home_screen.dart';
import '../../features/payments/presentation/payment_screen.dart';
import '../../features/profile/presentation/edit_profile_screen.dart';
import '../../features/profile/presentation/profile_screen.dart';
import '../../features/profile/presentation/settings_screen.dart';
import '../../features/profile/presentation/two_factor_setup_screen.dart';
import '../../features/notifications/presentation/notifications_screen.dart';
import '../../features/payments/presentation/payment_history_screen.dart';
import '../../features/labs/presentation/lab_results_screen.dart';
import '../../features/doctor/presentation/time_off_screen.dart';
import '../../features/doctor/presentation/issued_prescriptions_screen.dart';
import '../../features/profile/presentation/health_profile_screen.dart';
import '../../features/profile/presentation/privacy_settings_screen.dart';
import '../../features/profile/presentation/prescription_detail_screen.dart';
import '../../features/profile/presentation/record_access_screen.dart';
import '../../features/doctor/presentation/patient_history_screen.dart';
import '../../features/appointments/presentation/rate_doctor_screen.dart';
import '../../features/appointments/presentation/booking_confirmation_screen.dart';
import '../../features/appointments/data/appointment.dart';
import '../../features/doctor/data/verification_repository.dart';
import '../../features/doctor/presentation/doctor_verification_screen.dart';
import '../../features/legal/data/legal_repository.dart';
import '../../features/legal/presentation/legal_accept_screen.dart';
import '../../features/legal/presentation/legal_document_screen.dart';

/// Bridges Riverpod's [authControllerProvider] to go_router's
/// [Listenable]-based `refreshListenable`, so navigation reacts immediately
/// to sign in / sign out without polling.
class _AuthRefreshNotifier extends ChangeNotifier {
  _AuthRefreshNotifier(Ref ref) {
    ref.listen(authControllerProvider, (_, _) => notifyListeners());
    ref.listen(onboardingControllerProvider, (_, _) => notifyListeners());
    ref.listen(doctorSignupIntentProvider, (_, _) => notifyListeners());
    ref.listen(legalDocumentsProvider, (_, _) => notifyListeners());
  }
}

/// Lets code outside any specific screen's `BuildContext` (see
/// `CallOverlay`, which pushes the full-screen in-call UI as a real route)
/// push/pop on the app's root Navigator.
final rootNavigatorKey = GlobalKey<NavigatorState>();

final routerProvider = Provider<GoRouter>((ref) {
  final refreshNotifier = _AuthRefreshNotifier(ref);

  return GoRouter(
    navigatorKey: rootNavigatorKey,
    initialLocation: '/splash',
    refreshListenable: refreshNotifier,
    redirect: (context, state) {
      final authState = ref.read(authControllerProvider);
      final hasSeenWelcome = ref.read(onboardingControllerProvider);
      final location = state.matchedLocation;
      const publicRoutes = {
        '/welcome',
        '/login',
        '/register',
        '/forgot-password',
      };
      // Readable by anyone, at any point (Register links to them).
      const legalRoutes = {'/legal/terms', '/legal/privacy'};
      if (legalRoutes.contains(location)) return null;

      if (authState.isLoading) {
        // Only bounce to the splash screen for the initial session check on
        // cold start. A sign-in/sign-up submission from these screens also
        // sets this same loading state — redirecting away then would unmount
        // the screen mid-request, silently swallowing whatever error comes
        // back. Let those screens show their own inline spinner instead.
        if (publicRoutes.contains(location)) return null;
        return location == '/splash' ? null : '/splash';
      }

      final user = authState.value;
      final isLoggedIn = user != null;
      if (!isLoggedIn) {
        // First-time install: show the welcome carousel instead of dropping
        // straight into the login screen.
        if (!hasSeenWelcome) {
          return location == '/welcome' ? null : '/welcome';
        }
        if (location == '/welcome') return '/login';
        return publicRoutes.contains(location) ? null : '/login';
      }

      // Consent first: nobody uses the app until they've accepted the
      // current Terms and Privacy Policy (E23.2). Skipped until the
      // documents have loaded, so an offline launch isn't blocked.
      const legalAccept = '/legal/accept';
      final legalVersion = ref.read(legalDocumentsProvider).value?.version;
      if (legalVersion != null && user.legalAcceptedVersion != legalVersion) {
        return location == legalAccept ? null : legalAccept;
      }
      if (location == legalAccept) {
        return user.isDoctor ? '/doctor-home' : '/home';
      }

      // Doctors wait on the verification screen until an admin approves
      // their licence, and so does a new account that signed up as a
      // doctor (still a patient until it submits).
      const verification = '/doctor-verification';
      final applying = !user.isDoctor && ref.read(doctorSignupIntentProvider);
      if ((user.isDoctor && !user.isVerifiedDoctor) || applying) {
        return location == verification ? null : verification;
      }

      final isDoctor = user.role == 'doctor';
      final homeRoot = isDoctor ? '/doctor-home' : '/home';

      if (location == verification && isDoctor) return homeRoot;

      if (location == '/splash' || publicRoutes.contains(location)) {
        return homeRoot;
      }
      // Keep a patient out of the doctor shell and vice versa.
      if (isDoctor && location.startsWith('/home')) return homeRoot;
      if (!isDoctor && location.startsWith('/doctor-home')) return homeRoot;
      return null;
    },
    routes: [
      GoRoute(
        path: '/splash',
        builder: (context, state) => const SplashScreen(),
      ),
      GoRoute(
        path: '/welcome',
        builder: (context, state) => const WelcomeScreen(),
      ),
      GoRoute(path: '/login', builder: (context, state) => const LoginScreen()),
      GoRoute(
        path: '/forgot-password',
        builder: (context, state) => ForgotPasswordScreen(
          initialEmail: state.extra is String ? state.extra as String : '',
        ),
      ),
      GoRoute(
        path: '/register',
        builder: (context, state) => const RegisterScreen(),
      ),
      GoRoute(
        path: '/search',
        builder: (context, state) =>
            DoctorsListScreen(initialSpecialty: state.extra as String?),
      ),
      GoRoute(
        path: '/categories',
        builder: (context, state) => const AllCategoriesScreen(),
      ),
      GoRoute(
        path: '/ai-search',
        builder: (context, state) => const AiSymptomSearchScreen(),
      ),
      GoRoute(
        path: '/doctors/:id',
        builder: (context, state) =>
            DoctorDetailScreen(doctorId: state.pathParameters['id']!),
      ),
      GoRoute(
        path: '/book/:doctorId',
        builder: (context, state) =>
            BookAppointmentScreen(doctorId: state.pathParameters['doctorId']!),
        routes: [
          GoRoute(
            path: 'confirm',
            redirect: (context, state) => state.extra is BookingDraft
                ? null
                : '/book/${state.pathParameters['doctorId']}',
            builder: (context, state) =>
                BookingConfirmationScreen(draft: state.extra! as BookingDraft),
          ),
          GoRoute(
            path: 'pay',
            // The draft only exists in memory; without it (e.g. restored
            // after process death) fall back to the booking screen.
            redirect: (context, state) => state.extra is BookingDraft
                ? null
                : '/book/${state.pathParameters['doctorId']}',
            builder: (context, state) =>
                PaymentScreen(draft: state.extra! as BookingDraft),
          ),
        ],
      ),
      GoRoute(
        path: '/chat/:otherUserId',
        builder: (context, state) {
          final args = state.extra as ChatArgs?;
          return ChatScreen(
            otherUserId: state.pathParameters['otherUserId']!,
            otherUserName: args?.name ?? 'Chat',
            otherUserImage: args?.image,
            otherUserGender: args?.gender,
          );
        },
      ),
      GoRoute(
        path: '/new-chat',
        builder: (context, state) => const NewChatScreen(),
      ),
      GoRoute(path: '/calls', builder: (context, state) => const CallsScreen()),
      GoRoute(
        path: '/edit-profile',
        builder: (context, state) => const EditProfileScreen(),
      ),
      GoRoute(
        path: '/settings',
        builder: (context, state) => const SettingsScreen(),
      ),
      GoRoute(
        path: '/review/:appointmentId',
        builder: (context, state) =>
            RateDoctorScreen(appointment: state.extra! as Appointment),
      ),
      GoRoute(
        path: '/patients/:id/history',
        builder: (context, state) =>
            PatientHistoryScreen(patientId: state.pathParameters['id']!),
      ),
      GoRoute(
        path: '/doctor-home/time-off',
        builder: (context, state) => const TimeOffScreen(),
      ),
      GoRoute(
        path: '/doctor-home/prescriptions',
        builder: (context, state) => const IssuedPrescriptionsScreen(),
      ),
      GoRoute(
        path: '/lab-results',
        builder: (context, state) => const LabResultsScreen(),
      ),
      GoRoute(
        path: '/payments/history',
        builder: (context, state) => const PaymentHistoryScreen(),
      ),
      GoRoute(
        path: '/legal/accept',
        builder: (context, state) => const LegalAcceptScreen(),
      ),
      GoRoute(
        path: '/legal/terms',
        builder: (context, state) => const LegalDocumentScreen(privacy: false),
      ),
      GoRoute(
        path: '/legal/privacy',
        builder: (context, state) => const LegalDocumentScreen(privacy: true),
      ),
      GoRoute(
        path: '/doctor-verification',
        builder: (context, state) => const DoctorVerificationScreen(),
      ),
      GoRoute(
        path: '/notifications',
        builder: (context, state) => const NotificationsScreen(),
      ),
      GoRoute(
        path: '/settings/health-profile',
        builder: (context, state) => const HealthProfileScreen(),
      ),
      GoRoute(
        path: '/settings/privacy',
        builder: (context, state) => const PrivacySettingsScreen(),
      ),
      GoRoute(
        path: '/prescriptions',
        builder: (context, state) => const PrescriptionsScreen(),
      ),
      GoRoute(
        path: '/prescriptions/:id',
        builder: (context, state) =>
            PrescriptionDetailScreen(id: state.pathParameters['id']!),
      ),
      GoRoute(
        path: '/settings/record-access',
        builder: (context, state) => const RecordAccessScreen(),
      ),
      GoRoute(
        path: '/settings/two-factor',
        builder: (context, state) => const TwoFactorSetupScreen(),
      ),
      StatefulShellRoute.indexedStack(
        builder: (context, state, navigationShell) =>
            HomeShell(navigationShell: navigationShell),
        branches: [
          StatefulShellBranch(
            routes: [
              GoRoute(
                path: '/home',
                builder: (context, state) => const PatientHomeScreen(),
              ),
            ],
          ),
          StatefulShellBranch(
            routes: [
              GoRoute(
                path: '/home/chats',
                builder: (context, state) => const ChatListScreen(),
              ),
            ],
          ),
          StatefulShellBranch(
            routes: [
              GoRoute(
                path: '/home/appointments',
                builder: (context, state) => const MyAppointmentsScreen(),
              ),
            ],
          ),
          StatefulShellBranch(
            routes: [
              GoRoute(
                path: '/home/profile',
                builder: (context, state) => const ProfileScreen(),
              ),
            ],
          ),
        ],
      ),
      GoRoute(
        path: '/doctor-home/reviews',
        builder: (context, state) => const DoctorReviewsScreen(),
      ),
      GoRoute(
        path: '/doctor-home/prescriptions/new',
        builder: (context, state) {
          final extra = state.extra as Map<String, dynamic>? ?? {};
          return NewPrescriptionScreen(
            patientId: extra['patientId'] as String? ?? '',
            patientName: extra['patientName'] as String? ?? 'Patient',
            appointmentId: extra['appointmentId'] as String?,
          );
        },
      ),
      StatefulShellRoute.indexedStack(
        builder: (context, state, navigationShell) =>
            DoctorHomeShell(navigationShell: navigationShell),
        branches: [
          StatefulShellBranch(
            routes: [
              GoRoute(
                path: '/doctor-home',
                builder: (context, state) => const DoctorDashboardScreen(),
              ),
            ],
          ),
          StatefulShellBranch(
            routes: [
              GoRoute(
                path: '/doctor-home/chats',
                builder: (context, state) => const ChatListScreen(),
              ),
            ],
          ),
          StatefulShellBranch(
            routes: [
              GoRoute(
                path: '/doctor-home/appointments',
                builder: (context, state) => const DoctorAppointmentsScreen(),
              ),
            ],
          ),
          StatefulShellBranch(
            routes: [
              GoRoute(
                path: '/doctor-home/earnings',
                builder: (context, state) => const DoctorEarningsScreen(),
              ),
            ],
          ),
          StatefulShellBranch(
            routes: [
              GoRoute(
                path: '/doctor-home/profile',
                builder: (context, state) => const ProfileScreen(),
              ),
            ],
          ),
        ],
      ),
    ],
  );
});
