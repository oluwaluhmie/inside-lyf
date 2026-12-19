
import Header from "../components/Header";
import Footer from "../components/Footer";
import { Heart, Shield, Users, MessageSquare } from "lucide-react";

const CommunityGuidelines = () => {
  return (
    <div className="min-h-screen w-full flex flex-col bg-gradient-to-br from-background via-primary/5 to-secondary/5">
      <Header />
      <main className="flex-1 max-w-4xl w-full mx-auto px-4 sm:px-6 py-8">
        <div className="bg-card rounded-lg shadow-lg p-8">
          <h1 className="text-3xl font-bold mb-6 text-foreground">Community Guidelines</h1>
          <p className="text-lg text-muted-foreground mb-8">Our guidelines help create a safe, supportive environment where everyone can heal and grow together.</p>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
            <div className="bg-pink-500/10 rounded-lg p-6">
              <Heart className="w-8 h-8 text-pink-400 mb-3" />
              <h3 className="text-lg font-semibold mb-2">Lead with Compassion</h3>
              <p className="text-muted-foreground">Every person here is on their own healing journey. Approach all interactions with empathy and understanding.</p>
            </div>
            
            <div className="bg-primary/10 rounded-lg p-6">
              <Shield className="w-8 h-8 text-primary mb-3" />
              <h3 className="text-lg font-semibold mb-2">Respect Privacy</h3>
              <p className="text-muted-foreground">What's shared in our community stays in our community. Protect others' stories and personal information.</p>
            </div>
            
            <div className="bg-green-500/10 rounded-lg p-6">
              <Users className="w-8 h-8 text-green-400 mb-3" />
              <h3 className="text-lg font-semibold mb-2">Embrace Diversity</h3>
              <p className="text-muted-foreground">Welcome people from all backgrounds, identities, and experiences. Our differences make us stronger.</p>
            </div>
            
            <div className="bg-secondary/10 rounded-lg p-6">
              <MessageSquare className="w-8 h-8 text-secondary mb-3" />
              <h3 className="text-lg font-semibold mb-2">Communicate Kindly</h3>
              <p className="text-muted-foreground">Use respectful language and avoid judgment. Remember that words have power to heal or harm.</p>
            </div>
          </div>
          
          <div className="prose prose-lg max-w-none">
            <h2 className="text-2xl font-semibold mb-4 text-foreground">Detailed Guidelines</h2>
            
            <h3 className="text-xl font-semibold mb-3 text-foreground">✅ Do:</h3>
            <ul className="mb-6 space-y-2">
              <li>Share authentically from your own experience</li>
              <li>Offer support and encouragement to others</li>
              <li>Use content warnings for sensitive topics</li>
              <li>Report concerning behavior to moderators</li>
              <li>Respect others' boundaries and choices</li>
              <li>Celebrate others' progress and milestones</li>
            </ul>
            
            <h3 className="text-xl font-semibold mb-3 text-foreground">❌ Don't:</h3>
            <ul className="mb-6 space-y-2">
              <li>Give medical or professional advice</li>
              <li>Share others' personal information</li>
              <li>Use hate speech or discriminatory language</li>
              <li>Harass or bully other community members</li>
              <li>Share graphic content without warnings</li>
              <li>Promote harmful behaviors or substances</li>
            </ul>
            
            <h2 className="text-2xl font-semibold mb-4 text-foreground">Consequences</h2>
            <p className="mb-4">Violations of community guidelines may result in:</p>
            <ul className="mb-6 space-y-2">
              <li>Warning from moderators</li>
              <li>Temporary suspension from posting</li>
              <li>Removal from specific community circles</li>
              <li>Permanent ban from the platform</li>
            </ul>
            
            <div className="bg-yellow-500/10 border-l-4 border-yellow-500 p-4 mb-6">
              <p className="text-yellow-400"><strong>Remember:</strong> We're all here to support each other. When in doubt, choose kindness.</p>
            </div>
            
            <h2 className="text-2xl font-semibold mb-4 text-foreground">Reporting Issues</h2>
            <p className="mb-4">If you encounter behavior that violates our guidelines:</p>
            <ul className="space-y-2">
              <li>Use the report button on posts or comments</li>
              <li>Contact our moderation team directly</li>
              <li>Reach out to community leaders in your circles</li>
            </ul>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
};

export default CommunityGuidelines;
