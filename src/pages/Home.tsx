import { EditStage } from '../components/EditStage';
import { Footer } from '../components/Footer';
import { Header } from '../components/Header';
import { Hero } from '../components/Hero';
import { Memes } from '../components/Memes';
import { PfpMaker } from '../components/PfpMaker';
import { Toast } from '../components/Toast';

export default function Home() {
  return (
    <>
      <EditStage />
      <Header />
      <main id="top">
        <Hero />
        <PfpMaker />
        <Memes />
      </main>
      <Footer />
      <Toast />
    </>
  );
}
