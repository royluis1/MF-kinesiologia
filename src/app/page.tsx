import Appointment from "@/components/Appointment";
import EntryCards from "@/components/EntryCards";
import Hero from "@/components/Hero";
import Location from "@/components/Location";
import SiteFooter from "@/components/SiteFooter";
import TeamSection from "@/components/TeamSection";
import Treatments from "@/components/Treatments";
import WhatsAppButton from "@/components/WhatsAppButton";

export default function Home() {
  return (
    <>
      <Hero />
      <main>
        <EntryCards />
        <div className="w">
          <Treatments />
          <TeamSection />
        </div>
      </main>
      <Appointment />
      <Location />
      <SiteFooter />
      <WhatsAppButton />
    </>
  );
}
