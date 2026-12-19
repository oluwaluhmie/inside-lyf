
import { useState } from "react";
import Header from "../components/Header";
import Footer from "../components/Footer";
import { Mail, MessageSquare, Clock, MapPin } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";

const Contact = () => {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    subject: "",
    message: "",
  });
  const { toast } = useToast();

  const handleInputChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>
  ) => {
    const { id, value } = e.target;
    setFormData((prev) => ({ ...prev, [id]: value }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);

    try {
      const { error } = await supabase.functions.invoke("send-contact-email", {
        body: formData,
      });

      if (error) throw error;

      toast({
        title: "Message sent successfully!",
        description: "We'll get back to you as soon as possible.",
      });

      setFormData({
        name: "",
        email: "",
        subject: "",
        message: "",
      });
    } catch (error: any) {
      console.error("Error sending message:", error);
      toast({
        title: "Failed to send message",
        description: "Please try again later or email us directly.",
        variant: "destructive",
      });
    } finally {
      setIsSubmitting(false);
    }
  };
  return (
    <div className="min-h-screen w-full flex flex-col bg-gradient-to-br from-primary/5 via-background to-secondary/5">
      <Header />
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-8">
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold mb-4 text-foreground">Contact Us</h1>
          <p className="text-lg text-muted-foreground">We're here to help. Reach out to us with any questions or concerns.</p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          <div className="bg-card rounded-lg shadow-lg p-8">
            <h2 className="text-2xl font-bold mb-6 text-foreground">Get in Touch</h2>
            
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label htmlFor="name" className="block text-sm font-medium text-foreground mb-1">Name</label>
                <Input 
                  id="name" 
                  type="text" 
                  placeholder="Your full name" 
                  value={formData.name}
                  onChange={handleInputChange}
                  required
                />
              </div>
              
              <div>
                <label htmlFor="email" className="block text-sm font-medium text-foreground mb-1">Email</label>
                <Input 
                  id="email" 
                  type="email" 
                  placeholder="your.email@example.com"
                  value={formData.email}
                  onChange={handleInputChange}
                  required
                />
              </div>
              
              <div>
                <label htmlFor="subject" className="block text-sm font-medium text-foreground mb-1">Subject</label>
                <Input 
                  id="subject" 
                  type="text" 
                  placeholder="What's this about?"
                  value={formData.subject}
                  onChange={handleInputChange}
                  required
                />
              </div>
              
              <div>
                <label htmlFor="message" className="block text-sm font-medium text-foreground mb-1">Message</label>
                <Textarea 
                  id="message" 
                  placeholder="Tell us how we can help you..."
                  className="h-32"
                  value={formData.message}
                  onChange={handleInputChange}
                  required
                />
              </div>
              
              <Button type="submit" className="w-full" disabled={isSubmitting}>
                {isSubmitting ? "Sending..." : "Send Message"}
              </Button>
            </form>
          </div>

          <div className="space-y-6">
            <div className="bg-card rounded-lg shadow-lg p-6">
              <div className="flex items-center mb-4">
                <Mail className="w-6 h-6 text-primary mr-3" />
                <h3 className="text-lg font-semibold">Email Support</h3>
              </div>
              <p className="text-muted-foreground mb-2">For general inquiries and support:</p>
              <p className="text-primary font-medium">support@insidelyf.com</p>
            </div>
            
            <div className="bg-card rounded-lg shadow-lg p-6">
              <div className="flex items-center mb-4">
                <MessageSquare className="w-6 h-6 text-green-400 mr-3" />
                <h3 className="text-lg font-semibold">Community Support</h3>
              </div>
              <p className="text-muted-foreground mb-2">Questions about community guidelines:</p>
              <p className="text-green-400 font-medium">community@insidelyf.com</p>
            </div>
            
            <div className="bg-card rounded-lg shadow-lg p-6">
              <div className="flex items-center mb-4">
                <Clock className="w-6 h-6 text-secondary mr-3" />
                <h3 className="text-lg font-semibold">Response Time</h3>
              </div>
              <p className="text-muted-foreground">We typically respond within 24-48 hours during business days.</p>
            </div>
            
            <div className="bg-card rounded-lg shadow-lg p-6">
              <div className="flex items-center mb-4">
                <MapPin className="w-6 h-6 text-red-400 mr-3" />
                <h3 className="text-lg font-semibold">Our Mission</h3>
              </div>
              <p className="text-muted-foreground">Creating safe spaces for healing and connection across communities worldwide.</p>
            </div>
          </div>
        </div>
        
        <div className="mt-12 bg-gradient-to-r from-primary to-secondary rounded-lg p-8 text-white text-center">
          <h2 className="text-2xl font-bold mb-4">Need Immediate Help?</h2>
          <p className="mb-6">If you're experiencing a mental health crisis or need emergency support, please visit our Safety Resources page for comprehensive emergency contacts and crisis support information.</p>
          <Link to="/safety">
            <Button variant="secondary" size="lg" className="h-auto min-h-11 max-w-full whitespace-normal py-2">
              View Safety Resources & Emergency Contacts
            </Button>
          </Link>
        </div>
      </main>
      <Footer />
    </div>
  );
};

export default Contact;
