import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Users, Shield, TrendingUp, Award, Target, Globe, Zap } from 'lucide-react';
import heroImage from '../assets/hero-crowdfunding.jpg';
import { campaigns } from '../data/dummyCampaigns';

const Landing = () => {
  const featuredCampaigns = campaigns.filter(campaign => campaign.featured).slice(0, 3);

  const features = [
    {
      icon: Shield,
      title: "Transparency & Trust",
      description: "AI-powered trust scores, proof uploads, and real-time progress tracking ensure every donation creates genuine impact."
    },
    {
      icon: Award,
      title: "Gamified Experience", 
      description: "Earn badges, climb leaderboards, and maintain donation streaks while supporting causes you care about."
    },
    {
      icon: TrendingUp,
      title: "Smart Analytics",
      description: "Track your donation impact, discover trends, and get personalized campaign recommendations."
    },
    {
      icon: Globe,
      title: "Global Impact",
      description: "Connect with causes worldwide and see your contributions create meaningful change in communities."
    }
  ];

  const stats = [
    { label: "Lives Impacted", value: "12,450+" },
    { label: "Funds Raised", value: "₹12.7L+" },
    { label: "Active Campaigns", value: "89" },
    { label: "Success Rate", value: "94%" }
  ];

  const formatCurrency = (amount) => {
    return `₹${amount.toLocaleString()}`;
  };

  const getProgressPercentage = (raised, target) => {
    return Math.min((raised / target) * 100, 100);
  };

  return (
    <div className="min-h-screen">
      {/* Hero Section */}
      <section className="hero-background relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-br from-primary/20 via-secondary/20 to-accent/20"></div>
        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20 lg:py-32">
          <div className="grid lg:grid-cols-2 gap-12 items-center">
            {/* Text Content */}
            <div className="text-center lg:text-left">
              <h1 className="text-4xl md:text-5xl lg:text-6xl font-bold text-white mb-6 leading-tight fade-in-up">
                Fuel Ideas.{' '}
                <span className="text-transparent bg-clip-text bg-gradient-to-r from-yellow-300 to-orange-300">
                  Fund Causes.
                </span>{' '}
                <span className="text-transparent bg-clip-text bg-gradient-to-r from-green-300 to-blue-300">
                  Create Impact.
                </span>
              </h1>
              <p className="text-xl text-white/90 mb-8 max-w-2xl fade-in-up stagger-1">
                Join thousands of changemakers supporting innovative projects and meaningful causes. 
                Every contribution creates a ripple of positive change across communities.
              </p>
              <div className="flex flex-col sm:flex-row gap-4 justify-center lg:justify-start fade-in-up stagger-2">
                <Link to="/explore" className="btn-hero group">
                  Explore Campaigns
                  <ArrowRight className="w-5 h-5 ml-2 group-hover:translate-x-1 transition-transform" />
                </Link>
                <Link to="/signup" className="btn-outline-hero">
                  Start Creating
                </Link>
              </div>
            </div>

            {/* Hero Image */}
            <div className="relative fade-in-up stagger-3">
              <div className="absolute inset-0 bg-gradient-to-tr from-primary/30 to-accent/30 rounded-3xl blur-3xl transform scale-105"></div>
              <img 
                src={heroImage} 
                alt="People collaborating on innovative projects" 
                className="relative w-full h-96 lg:h-[500px] object-cover rounded-3xl shadow-2xl"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Stats Section */}
      <section className="py-16 bg-muted/30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-8">
            {stats.map((stat, index) => (
              <div key={stat.label} className={`text-center fade-in-up stagger-${index + 1}`}>
                <div className="text-3xl lg:text-4xl font-bold text-primary mb-2">
                  {stat.value}
                </div>
                <div className="text-muted-foreground font-medium">
                  {stat.label}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section className="py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-16">
            <h2 className="text-3xl lg:text-4xl font-bold text-foreground mb-4 fade-in-up">
              Why Choose CrowdFundIt?
            </h2>
            <p className="text-xl text-muted-foreground max-w-3xl mx-auto fade-in-up stagger-1">
              We're revolutionizing crowdfunding with transparency, gamification, and smart technology 
              to maximize your impact and ensure every donation counts.
            </p>
          </div>
          
          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-8">
            {features.map((feature, index) => (
              <div key={feature.title} className={`card-elegant p-8 text-center fade-in-up stagger-${index + 1}`}>
                <div className="w-16 h-16 bg-gradient-primary rounded-2xl flex items-center justify-center mx-auto mb-6 hero-glow">
                  <feature.icon className="w-8 h-8 text-white" />
                </div>
                <h3 className="text-xl font-semibold text-foreground mb-4">
                  {feature.title}
                </h3>
                <p className="text-muted-foreground leading-relaxed">
                  {feature.description}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Featured Campaigns */}
      <section className="py-20 bg-muted/30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-16">
            <h2 className="text-3xl lg:text-4xl font-bold text-foreground mb-4 fade-in-up">
              Featured Campaigns
            </h2>
            <p className="text-xl text-muted-foreground max-w-3xl mx-auto fade-in-up stagger-1">
              Discover inspiring projects and causes that are making a real difference. 
              Your support can help these initiatives reach their goals.
            </p>
          </div>

          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-8 mb-12">
            {featuredCampaigns.map((campaign, index) => (
              <div key={campaign.id} className={`card-elegant overflow-hidden fade-in-up stagger-${index + 1}`}>
                <div className="relative">
                  <img 
                    src={campaign.image} 
                    alt={campaign.title}
                    className="w-full h-48 object-cover"
                  />
                  <div className="absolute top-4 right-4">
                    <span className="px-3 py-1 bg-primary/90 text-primary-foreground text-sm font-medium rounded-full">
                      {campaign.category}
                    </span>
                  </div>
                </div>
                
                <div className="p-6">
                  <h3 className="text-xl font-semibold text-foreground mb-2 line-clamp-2">
                    {campaign.title}
                  </h3>
                  <p className="text-muted-foreground mb-4 line-clamp-3">
                    {campaign.description}
                  </p>
                  
                  <div className="space-y-4">
                    <div className="progress-bar">
                      <progress
                        className="w-full h-3 appearance-none"
                        value={getProgressPercentage(campaign.raisedAmount, campaign.targetAmount)}
                        max={100}
                        aria-label="Campaign progress"
                      />
                    </div>
                    
                    <div className="flex justify-between text-sm">
                      <span className="font-semibold text-foreground">
                        {formatCurrency(campaign.raisedAmount)} raised
                      </span>
                      <span className="text-muted-foreground">
                        of {formatCurrency(campaign.targetAmount)}
                      </span>
                    </div>
                    
                    <div className="flex justify-between items-center pt-2">
                      <div className="text-sm text-muted-foreground">
                        <Users className="w-4 h-4 inline mr-1" />
                        {campaign.donorCount} donors
                      </div>
                      <Link 
                        to={`/campaign/${campaign.id}`}
                        className="px-6 py-2 bg-primary text-primary-foreground rounded-lg hover:bg-primary-dark transition-colors font-medium"
                      >
                        Donate Now
                      </Link>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="text-center">
            <Link to="/explore" className="btn-hero">
              View All Campaigns
              <ArrowRight className="w-5 h-5 ml-2" />
            </Link>
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-20 bg-gradient-hero relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-br from-primary/20 to-accent/20"></div>
        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <div className="max-w-4xl mx-auto">
            <h2 className="text-3xl lg:text-5xl font-bold text-white mb-6 fade-in-up">
              Ready to Make a Difference?
            </h2>
            <p className="text-xl text-white/90 mb-8 fade-in-up stagger-1">
              Join our community of changemakers today. Whether you want to support causes 
              or launch your own campaign, CrowdFundIt makes it easy to create positive impact.
            </p>
            <div className="flex flex-col sm:flex-row gap-4 justify-center fade-in-up stagger-2">
              <Link to="/signup" className="btn-hero bg-white text-primary hover:bg-white/90">
                <Target className="w-5 h-5 mr-2" />
                Join as Donor
              </Link>
              <Link to="/creator-dashboard" className="btn-outline-hero border-white text-white hover:bg-white hover:text-primary">
                <Target className="w-5 h-5 mr-2" />
                Start Campaign
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};

export default Landing;