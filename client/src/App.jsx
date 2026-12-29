import { useEffect } from 'react';
import { BrowserRouter as Router, Navigate, Route, Routes, useLocation, useNavigationType } from 'react-router-dom';
import Layout from '@/components/Layout';
import WorkshopsFlow from '@/pages/WorkshopsFlow';
import ClubsPage from '@/pages/ClubsPage';
// import ComingSoonPage from '@/pages/ComingSoonPage';
import ClubDetailPage from '@/pages/ClubDetailPage';
import PanelPage from '@/pages/PanelPage';
import JoinPage from '@/pages/JoinPage';
import ResultPage from '@/pages/ResultPage';
import YaldaIntro, { YaldaPoem } from '@/pages/Yalda405Page';
import { AboutPage, ContactPage, TermsPage } from '@/pages/InfoPage';
import StepWizard, { callTwoSteps } from '@/components/club-owner-call/wizard/StepWizard';

// BrowserRouter keeps the previous page's scroll position, so a new page would
// open halfway down. Back/forward (POP) is left alone so the browser restores it.
function ScrollToTop() {
  const { pathname } = useLocation();
  const navType = useNavigationType();
  useEffect(() => {
    if (navType !== 'POP') window.scrollTo(0, 0);
  }, [pathname, navType]);
  return null;
}

export default function App() {
  return (
    <Router>
      <ScrollToTop />
      <Routes>
        {/* Placeholder path — final URL not decided yet. */}
        <Route path="/club-owner-call" element={<div className="club-owner-call"><StepWizard /></div>} />
        <Route path="/club-owner-call-2" element={<div className="club-owner-call"><StepWizard key="club-owner-2" callId="club-owner-2" steps={callTwoSteps} /></div>} />
        {/* <Route path="/" element={<ComingSoonPage />} /> */}
        <Route path="/" element={<ClubsPage />} />
        <Route path="/clubs" element={<Navigate to="/" replace />} />
        <Route path="/clubs/:id" element={<ClubDetailPage />} />
        <Route path="/join/:id" element={<JoinPage />} />
        <Route path="/result/:kind" element={<ResultPage />} />
        <Route path="/panel" element={<PanelPage />} />
        <Route path="/panel/payments" element={<PanelPage />} />
        <Route path="/yalda405" element={<YaldaIntro />} />
        <Route path="/yalda405/:n" element={<YaldaPoem />} />
        <Route path="/about" element={<AboutPage />} />
        <Route path="/contact" element={<ContactPage />} />
        <Route path="/terms" element={<TermsPage />} />
        <Route element={<Layout />}>
          <Route path="/workshops" element={<WorkshopsFlow />} />
        </Route>
      </Routes>
    </Router>
  );
}
