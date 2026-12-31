import { useState, useEffect } from 'react';
import { Plus, Edit, Trash2, Save, X, Search, Flame, Leaf, Droplets, Sparkles, Users } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { toast } from '@/hooks/use-toast';
import { NavigationSidebar } from '@/components/NavigationSidebar';
import { CommunityMixesAdmin } from '@/components/admin/CommunityMixesAdmin';
import {
  getHookahs,
  getTobaccoTypes,
  getFlavors,
  getRecommendedMixes,
  createHookah,
  createTobaccoType,
  createFlavor,
  createRecommendedMix,
  updateHookah,
  updateTobaccoType,
  updateFlavor,
  updateRecommendedMix,
  deleteHookah,
  deleteTobaccoType,
  deleteFlavor,
  deleteRecommendedMix,
  publishMenuSnapshot,
  getFeaturedHookah,
  setFeaturedHookah,
  clearFeaturedHookah,
} from '@/services/menuService';
import { DatabaseHookah, DatabaseTobaccoType, DatabaseFlavor, DatabaseRecommendedMix } from '@/types/database';
import type { FeaturedHookah } from '@/types/database';
import { MAX_PROMO_TEXT_LENGTH } from '@/services/hookahOfTheDay';
import { Checkbox } from '@/components/ui/checkbox';
import { setSeasonalTheme } from '@/services/themeService';
import type { SeasonalTheme } from '@/services/seasonalTheme';
import { useSeasonalTheme } from '@/contexts/SeasonalThemeContext';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { FileUpload } from '@/components/ui/file-upload';
import { FLAVOR_NAMES_EN, flavorKey, flavorNameEn } from '@/services/flavorNames';
import { TOBACCO_GUIDE } from '@/services/tobaccoGuide';

const THEME_LABELS: Record<Exclude<SeasonalTheme, null>, string> = {
  christmas: 'Christmas',
  newyear: "New Year's Eve",
};

const THEME_OPTIONS: { value: SeasonalTheme; label: string }[] = [
  { value: null, label: 'Off' },
  { value: 'christmas', label: THEME_LABELS.christmas },
  { value: 'newyear', label: THEME_LABELS.newyear },
];

const MenuManagement = () => {
  const [hookahs, setHookahs] = useState<DatabaseHookah[]>([]);
  const [tobaccoTypes, setTobaccoTypes] = useState<DatabaseTobaccoType[]>([]);
  const [flavors, setFlavors] = useState<DatabaseFlavor[]>([]);
  const [recommendedMixes, setRecommendedMixes] = useState<DatabaseRecommendedMix[]>([]);
  const [featured, setFeatured] = useState<FeaturedHookah | undefined>(undefined);
  const [featuredPromo, setFeaturedPromo] = useState('');
  const [featuredSaving, setFeaturedSaving] = useState(false);
  const { theme, setTheme } = useSeasonalTheme();
  const [themeSaving, setThemeSaving] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('hookahs');
  
  // Search states for each tab
  const [hookahSearch, setHookahSearch] = useState('');
  const [tobaccoSearch, setTobaccoSearch] = useState('');
  const [flavorSearch, setFlavorSearch] = useState('');
  const [mixSearch, setMixSearch] = useState('');
  
  const [isHookahModalOpen, setIsHookahModalOpen] = useState(false);
  const [isTobaccoModalOpen, setIsTobaccoModalOpen] = useState(false);
  const [isFlavorModalOpen, setIsFlavorModalOpen] = useState(false);
  const [isMixModalOpen, setIsMixModalOpen] = useState(false);

  const [hookahForm, setHookahForm] = useState({
    name: '',
    price: '',
    image: '',
    isActive: true,
    hasLED: false,
    hasColoredWater: false,
    hasAlcohol: false,
    hasFruits: false
  });

  const [tobaccoForm, setTobaccoForm] = useState({
    name: '',
    description: '',
    type: 'virginia' as 'virginia' | 'darkblend' | 'cigarleaf' | 'mix',
    image: '',
    strengthRange: { min: '', max: '' },
    isActive: true
  });

  const [flavorForm, setFlavorForm] = useState({
    name: '',
    nameEn: '',
    image: '',
    compatibleTobaccoTypes: ['virginia'] as ('virginia' | 'darkblend' | 'cigarleaf')[],
    isActive: true
  });

  const [mixForm, setMixForm] = useState({
    name: '',
    price: '',
    category: '',
    mainImage: '',
    flavorImages: [''],
    bgColor: 'bg-teal-500',
    promoText: '',
    contents: '',
    isActive: true
  });

  const [editingHookah, setEditingHookah] = useState<DatabaseHookah | null>(null);
  const [editingTobacco, setEditingTobacco] = useState<DatabaseTobaccoType | null>(null);
  const [editingFlavor, setEditingFlavor] = useState<DatabaseFlavor | null>(null);
  const [editingMix, setEditingMix] = useState<DatabaseRecommendedMix | null>(null);

  useEffect(() => {
    if (tobaccoForm.type === 'mix' && !editingTobacco) {
      setTobaccoForm(prev => ({
        ...prev,
        strengthRange: { min: '3', max: '7' }
      }));
    }
  }, [tobaccoForm.type, editingTobacco]);

  const loadMenuData = async () => {
    try {
      setIsLoading(true);
      const [hookahsData, tobaccoData, flavorsData, mixesData, featuredData] = await Promise.all([
        getHookahs(),
        getTobaccoTypes(),
        getFlavors(),
        getRecommendedMixes(),
        getFeaturedHookah()
      ]);

      setHookahs(hookahsData);
      setTobaccoTypes(tobaccoData);
      setFlavors(flavorsData);
      setRecommendedMixes(mixesData);
      setFeatured(featuredData);
      // Seeded from the stored value so editing the line and then picking a
      // hookah does not silently wipe the promo text that is already live.
      setFeaturedPromo(featuredData?.promoText ?? '');
    } catch (error) {
      console.error('Error loading menu data:', error);
      toast({
        title: "Error",
        description: "Failed to load menu data.",
        variant: "destructive"
      });
    } finally {
      setIsLoading(false);
    }
  };

  // Guests read a denormalized snapshot, so every mutation has to republish it.
  // Local state is refreshed either way so the admin never sees stale rows.
  const publishAndReload = async () => {
    try {
      await publishMenuSnapshot();
    } catch (error) {
      console.error('Error publishing menu snapshot:', error);
      toast({
        title: "Saved, but not published",
        description: "Guests may see the previous menu. Try saving again.",
        variant: "destructive"
      });
    }
    await loadMenuData();
  };

  const handleEditHookah = (hookah: DatabaseHookah) => {
    setEditingHookah(hookah);
    setHookahForm({
      name: hookah.name,
      price: hookah.price.toString(),
      image: hookah.image,
      isActive: hookah.isActive,
      hasLED: hookah.hasLED || false,
      hasColoredWater: hookah.hasColoredWater || false,
      hasAlcohol: hookah.hasAlcohol || false,
      hasFruits: hookah.hasFruits || false
    });
    setIsHookahModalOpen(true);
  };

  // Picking a new hookah IS the unset of the previous one - the pointer holds a
  // single id - so there is nothing to clear first.
  // Customers pick it up on their next page load. Not part of the menu
  // snapshot, so no republish is needed.
  const handleSeasonalTheme = async (next: SeasonalTheme) => {
    if (next === theme) return;
    setThemeSaving(true);
    try {
      await setSeasonalTheme(next);
      setTheme(next);
      toast({ title: next ? `${THEME_LABELS[next]} theme on` : 'Seasonal theme off' });
    } catch (error) {
      console.error('Error saving the theme:', error);
      toast({ title: 'Could not change the theme', description: 'Try again.', variant: 'destructive' });
    } finally {
      setThemeSaving(false);
    }
  };

  const handleSetFeatured = async (hookahId: string) => {
    setFeaturedSaving(true);
    try {
      await setFeaturedHookah(hookahId, featuredPromo);
      await publishAndReload();
      toast({ title: 'Hookah of the day updated' });
    } catch (error) {
      console.error('Error setting hookah of the day:', error);
      toast({
        title: 'Could not update the hookah of the day',
        variant: 'destructive',
      });
    } finally {
      setFeaturedSaving(false);
    }
  };

  const handleClearFeatured = async () => {
    setFeaturedSaving(true);
    try {
      await clearFeaturedHookah();
      setFeaturedPromo('');
      await publishAndReload();
      toast({ title: 'Hookah of the day cleared' });
    } catch (error) {
      console.error('Error clearing hookah of the day:', error);
      toast({
        title: 'Could not clear the hookah of the day',
        variant: 'destructive',
      });
    } finally {
      setFeaturedSaving(false);
    }
  };

  const handleEditTobacco = (tobacco: DatabaseTobaccoType) => {
    setEditingTobacco(tobacco);
    setTobaccoForm({
      name: tobacco.name,
      description: tobacco.description,
      type: tobacco.type,
      image: tobacco.image,
      strengthRange: { 
        min: tobacco.strengthRange.min.toString(), 
        max: tobacco.strengthRange.max.toString() 
      },
      isActive: tobacco.isActive
    });
    setIsTobaccoModalOpen(true);
  };

  const handleEditFlavor = (flavor: DatabaseFlavor) => {
    setEditingFlavor(flavor);
    setFlavorForm({
      name: flavor.name,
      nameEn: flavor.nameEn ?? '',
      image: flavor.image,
      compatibleTobaccoTypes: flavor.compatibleTobaccoTypes,
      isActive: flavor.isActive
    });
    setIsFlavorModalOpen(true);
  };

  const handleEditMix = (mix: DatabaseRecommendedMix) => {
    setEditingMix(mix);
    setMixForm({
      name: mix.name,
      price: mix.price.toString(),
      category: mix.category,
      mainImage: mix.mainImage,
      flavorImages: mix.flavorImages,
      bgColor: mix.bgColor,
      promoText: mix.promoText || '',
      contents: mix.contents ?? '',
      isActive: mix.isActive
    });
    setIsMixModalOpen(true);
  };

  const handleCreateHookah = async () => {
    try {
      const formData = {
        ...hookahForm,
        price: Number(hookahForm.price) || 0
      };

      if (editingHookah) {
        await updateHookah(editingHookah.id, formData);
        toast({
          title: "Success",
          description: "Hookah updated successfully!"
        });
      } else {
        await createHookah(formData);
        toast({
          title: "Success",
          description: "Hookah created successfully!"
        });
      }
      setIsHookahModalOpen(false);
      setEditingHookah(null);
      setHookahForm({ name: '', price: '', image: '', isActive: true, hasLED: false, hasColoredWater: false, hasAlcohol: false, hasFruits: false });
      publishAndReload();
    } catch (error) {
      toast({
        title: "Error",
        description: `Failed to ${editingHookah ? 'update' : 'create'} hookah.`,
        variant: "destructive"
      });
    }
  };

  const handleCreateTobacco = async () => {
    try {
      const formData = {
        ...tobaccoForm,
        strengthRange: {
          min: Number(tobaccoForm.strengthRange.min) || 1,
          max: Number(tobaccoForm.strengthRange.max) || 5
        }
      };

      if (editingTobacco) {
        await updateTobaccoType(editingTobacco.id, formData);
        toast({
          title: "Success",
          description: "Tobacco type updated successfully!"
        });
      } else {
        await createTobaccoType(formData);
        toast({
          title: "Success",
          description: "Tobacco type created successfully!"
        });
      }
      setIsTobaccoModalOpen(false);
      setEditingTobacco(null);
      setTobaccoForm({
        name: '',
        description: '',
        type: 'virginia',
        image: '',
        strengthRange: { min: '', max: '' },
        isActive: true
      });
      publishAndReload();
    } catch (error) {
      toast({
        title: "Error",
        description: `Failed to ${editingTobacco ? 'update' : 'create'} tobacco type.`,
        variant: "destructive"
      });
    }
  };

  const handleCreateFlavor = async () => {
    try {
      // Blank means "use the built-in translation" (services/flavorNames).
      const flavorData = { ...flavorForm, nameEn: flavorForm.nameEn.trim() };
      if (editingFlavor) {
        await updateFlavor(editingFlavor.id, flavorData);
        toast({
          title: "Success",
          description: "Flavor updated successfully!"
        });
      } else {
        await createFlavor(flavorData);
        toast({
          title: "Success",
          description: "Flavor created successfully!"
        });
      }
      setIsFlavorModalOpen(false);
      setEditingFlavor(null);
      setFlavorForm({
        name: '',
        nameEn: '',
        image: '',
        compatibleTobaccoTypes: ['virginia'],
        isActive: true
      });
      publishAndReload();
    } catch (error) {
      toast({
        title: "Error",
        description: `Failed to ${editingFlavor ? 'update' : 'create'} flavor.`,
        variant: "destructive"
      });
    }
  };

  const handleCreateMix = async () => {
    try {
      const formData = {
        ...mixForm,
        contents: mixForm.contents.trim(),
        price: Number(mixForm.price) || 0
      };

      if (editingMix) {
        await updateRecommendedMix(editingMix.id, formData);
        toast({
          title: "Success",
          description: "Recommended mix updated successfully!"
        });
      } else {
        await createRecommendedMix(formData);
        toast({
          title: "Success",
          description: "Recommended mix created successfully!"
        });
      }
      setIsMixModalOpen(false);
      setEditingMix(null);
      setMixForm({
        name: '',
        price: '',
        category: '',
        mainImage: '',
        flavorImages: [''],
        bgColor: 'bg-teal-500',
        promoText: '',
        contents: '',
        isActive: true
      });
      publishAndReload();
    } catch (error) {
      toast({
        title: "Error",
        description: `Failed to ${editingMix ? 'update' : 'create'} recommended mix.`,
        variant: "destructive"
      });
    }
  };

  const handleDeleteHookah = async (id: string) => {
    if (confirm('Are you sure you want to delete this hookah?')) {
      try {
        await deleteHookah(id);
        toast({
          title: "Success",
          description: "Hookah deleted successfully!"
        });
        publishAndReload();
      } catch (error) {
        toast({
          title: "Error",
          description: "Failed to delete hookah.",
          variant: "destructive"
        });
      }
    }
  };

  const handleDeleteTobacco = async (id: string) => {
    if (confirm('Are you sure you want to delete this tobacco type?')) {
      try {
        await deleteTobaccoType(id);
        toast({
          title: "Success",
          description: "Tobacco type deleted successfully!"
        });
        publishAndReload();
      } catch (error) {
        toast({
          title: "Error",
          description: "Failed to delete tobacco type.",
          variant: "destructive"
        });
      }
    }
  };

  const handleDeleteFlavor = async (id: string) => {
    if (confirm('Are you sure you want to delete this flavor?')) {
      try {
        await deleteFlavor(id);
        toast({
          title: "Success",
          description: "Flavor deleted successfully!"
        });
        publishAndReload();
      } catch (error) {
        toast({
          title: "Error",
          description: "Failed to delete flavor.",
          variant: "destructive"
        });
      }
    }
  };

  const handleDeleteMix = async (id: string) => {
    if (confirm('Are you sure you want to delete this recommended mix?')) {
      try {
        await deleteRecommendedMix(id);
        toast({
          title: "Success",
          description: "Recommended mix deleted successfully!"
        });
        publishAndReload();
      } catch (error) {
        toast({
          title: "Error",
          description: "Failed to delete recommended mix.",
          variant: "destructive"
        });
      }
    }
  };

  const resetModals = () => {
    setEditingHookah(null);
    setEditingTobacco(null);
    setEditingFlavor(null);
    setEditingMix(null);
  };

  useEffect(() => {
    loadMenuData();
  }, []);

  // Filtered lists based on search
  const filteredHookahs = hookahs.filter(hookah => 
    hookah.name.toLowerCase().includes(hookahSearch.toLowerCase())
  );
  
  const filteredTobaccoTypes = tobaccoTypes.filter(tobacco => 
    tobacco.name.toLowerCase().includes(tobaccoSearch.toLowerCase()) ||
    tobacco.description.toLowerCase().includes(tobaccoSearch.toLowerCase()) ||
    tobacco.type.toLowerCase().includes(tobaccoSearch.toLowerCase())
  );
  
  const filteredFlavors = flavors.filter(flavor => 
    flavor.name.toLowerCase().includes(flavorSearch.toLowerCase()) ||
    flavor.compatibleTobaccoTypes.some(type => type.toLowerCase().includes(flavorSearch.toLowerCase()))
  );
  
  const filteredMixes = recommendedMixes.filter(mix => 
    mix.name.toLowerCase().includes(mixSearch.toLowerCase()) ||
    mix.category.toLowerCase().includes(mixSearch.toLowerCase())
  );

  return (
    <div className="min-h-screen bg-turbo-dark text-turbo-text pb-20">
      <header className="flex items-center justify-between p-4 border-b border-border">
        <NavigationSidebar />
        <h1 className="text-2xl font-bold tracking-wider">MENU MANAGEMENT</h1>
        <div className="w-10" />
      </header>

      <div className="container mx-auto px-4 py-6">
        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          <TabsList className="hidden">
            <TabsTrigger value="hookahs">Hookahs</TabsTrigger>
            <TabsTrigger value="tobacco">Tobacco Types</TabsTrigger>
            <TabsTrigger value="flavors">Flavors</TabsTrigger>
            <TabsTrigger value="mixes">Recommended Mixes</TabsTrigger>
            <TabsTrigger value="community">Community Mixes</TabsTrigger>
          </TabsList>

          <TabsContent value="hookahs">
            <div className="flex justify-between items-center mb-6">
              <h2 className="text-xl font-semibold">Manage Hookahs</h2>
              <Button onClick={() => setIsHookahModalOpen(true)}>
                <Plus className="h-4 w-4 mr-2" />
                Add Hookah
              </Button>
            </div>

            <Card className="bg-turbo-card border-amber-400/40 mb-6">
              <CardContent className="space-y-3 p-4">
                <div>
                  <h3 id="seasonal-theme-label" className="font-semibold">Seasonal theme</h3>
                  <p className="text-xs text-turbo-muted">
                    Changes the colours and decorations on every customer page. Christmas:
                    Santa, snow and a garland. New Year's Eve: midnight blue and gold,
                    fireworks, confetti and a countdown to midnight. Staff pages are not affected.
                  </p>
                </div>
                <div role="radiogroup" aria-labelledby="seasonal-theme-label" className="flex flex-wrap gap-2">
                  {THEME_OPTIONS.map(({ value, label }) => (
                    <Button
                      key={label}
                      type="button"
                      role="radio"
                      aria-checked={theme === value}
                      variant={theme === value ? 'default' : 'outline'}
                      disabled={themeSaving}
                      onClick={() => handleSeasonalTheme(value)}
                      className="min-h-11"
                    >
                      {label}
                    </Button>
                  ))}
                </div>
              </CardContent>
            </Card>

            <Card className="bg-turbo-card border-amber-400/40 mb-6">
              <CardContent className="p-4 space-y-3">
                <h3 className="font-semibold">Hookah of the day</h3>
                <p className="text-xs text-turbo-muted">
                  Shown as a banner above the menu and badged in the hookah list.
                  One at a time — picking a new one replaces the current.
                </p>

                <Input
                  placeholder="Optional promo line, e.g. Smooth and slow"
                  value={featuredPromo}
                  maxLength={MAX_PROMO_TEXT_LENGTH}
                  onChange={(e) => setFeaturedPromo(e.target.value)}
                  // Disabled mid-save like the Select and buttons: loadMenuData
                  // re-seeds this field from the server when the write returns,
                  // so keystrokes typed during the round trip would be silently
                  // discarded.
                  disabled={featuredSaving}
                  className="bg-turbo-dark border-border text-turbo-text"
                />
                <p className="text-right text-[10px] text-turbo-muted">
                  {`${featuredPromo.length}/${MAX_PROMO_TEXT_LENGTH}`}
                </p>

                <div className="flex flex-wrap items-center gap-2">
                  <Select
                    value={featured?.hookahId ?? ''}
                    onValueChange={handleSetFeatured}
                    disabled={featuredSaving}
                  >
                    <SelectTrigger className="w-64 bg-turbo-dark border-border">
                      <SelectValue placeholder="Choose a hookah" />
                    </SelectTrigger>
                    <SelectContent>
                      {/* Active only, so the ordinary path cannot create a
                          dangling pointer. The resolver still guards the case,
                          because a hookah can be deactivated after it was
                          featured. */}
                      {hookahs.filter((h) => h.isActive).map((hookah) => (
                        <SelectItem key={hookah.id} value={hookah.id}>
                          {hookah.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>

                  {/* The Select fires onValueChange only when the value
                      actually changes, so re-picking the hookah that is already
                      featured saves nothing. Without this button an admin who
                      wants to reword the promo line - and keep the same hookah -
                      has no way to save it at all. Shown only when the text
                      differs from what is stored, so it is never a no-op. */}
                  {featured && featuredPromo !== (featured.promoText ?? '') && (
                    <Button
                      onClick={() => handleSetFeatured(featured.hookahId)}
                      disabled={featuredSaving}
                    >
                      Save promo line
                    </Button>
                  )}

                  {featured && (
                    <Button
                      variant="outline"
                      onClick={handleClearFeatured}
                      disabled={featuredSaving}
                    >
                      Clear
                    </Button>
                  )}
                </div>

                {featured && !hookahs.some((h) => h.id === featured.hookahId && h.isActive) && (
                  // The featured hookah was deleted or switched off after being
                  // picked. Customers see nothing; say so here, where it can be
                  // fixed.
                  <p className="text-xs text-destructive">
                    The featured hookah is no longer active, so customers are not seeing it.
                  </p>
                )}
              </CardContent>
            </Card>

            <div className="relative mb-6">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-turbo-muted h-4 w-4" />
              <Input
                placeholder="Search hookahs by name..."
                value={hookahSearch}
                onChange={(e) => setHookahSearch(e.target.value)}
                className="pl-10 bg-turbo-card border-border text-turbo-text"
              />
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredHookahs.map((hookah) => (
                <Card key={hookah.id} className="bg-turbo-card border-border">
                  <CardContent className="p-4">
                    <img src={hookah.image} alt={hookah.name} className="w-full h-32 object-cover rounded mb-2" />
                    <h3 className="font-semibold">{hookah.name}</h3>
                    <p className="text-amber-400 font-bold">{`${hookah.price} Lei`}</p>
                    <p className="text-xs text-turbo-muted">{`Active: ${hookah.isActive ? 'Yes' : 'No'}`}</p>
                    {(hookah.hasLED || hookah.hasColoredWater || hookah.hasAlcohol || hookah.hasFruits) && (
                      <div className="mt-2 flex flex-wrap gap-1">
                        {hookah.hasLED && (
                          <span className="text-xs bg-purple-500/20 text-purple-400 px-2 py-0.5 rounded">LED</span>
                        )}
                        {hookah.hasColoredWater && (
                          <span className="text-xs bg-blue-500/20 text-blue-400 px-2 py-0.5 rounded">Color</span>
                        )}
                        {hookah.hasAlcohol && (
                          <span className="text-xs bg-red-500/20 text-red-400 px-2 py-0.5 rounded">Alcohol</span>
                        )}
                        {hookah.hasFruits && (
                          <span className="text-xs bg-green-500/20 text-green-400 px-2 py-0.5 rounded">Fruits</span>
                        )}
                      </div>
                    )}
                    <div className="flex gap-2 mt-2">
                      <Button 
                        size="sm" 
                        variant="outline"
                        onClick={() => handleEditHookah(hookah)}
                      >
                        <Edit className="h-3 w-3 mr-1" />
                        Edit
                      </Button>
                      <Button 
                        size="sm" 
                        variant="destructive"
                        onClick={() => handleDeleteHookah(hookah.id)}
                      >
                        <Trash2 className="h-3 w-3 mr-1" />
                        Delete
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </TabsContent>

          <TabsContent value="tobacco">
            <div className="flex justify-between items-center mb-6">
              <h2 className="text-xl font-semibold">Manage Tobacco Types</h2>
              <Button onClick={() => setIsTobaccoModalOpen(true)}>
                <Plus className="h-4 w-4 mr-2" />
                Add Tobacco Type
              </Button>
            </div>
            
            <div className="relative mb-6">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-turbo-muted h-4 w-4" />
              <Input
                placeholder="Search tobacco types by name, description, or type..."
                value={tobaccoSearch}
                onChange={(e) => setTobaccoSearch(e.target.value)}
                className="pl-10 bg-turbo-card border-border text-turbo-text"
              />
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredTobaccoTypes.map((tobacco) => (
                <Card key={tobacco.id} className="bg-turbo-card border-border">
                  <CardContent className="p-4">
                    <div className="flex items-center gap-4">
                      <img src={tobacco.image} alt={tobacco.name} className="w-16 h-16 object-cover rounded" />
                      <div className="flex-1">
                        <h3 className="font-semibold">{tobacco.name}</h3>
                        <p className="text-sm text-turbo-muted">{tobacco.description}</p>
                        <p className="text-xs">{`Type: ${tobacco.type}`}</p>
                        <p className="text-xs">{`Strength: ${tobacco.strengthRange.min}-${tobacco.strengthRange.max}`}</p>
                      </div>
                    </div>
                    <div className="flex gap-2 mt-2">
                      <Button 
                        size="sm" 
                        variant="outline"
                        onClick={() => handleEditTobacco(tobacco)}
                      >
                        <Edit className="h-3 w-3 mr-1" />
                        Edit
                      </Button>
                      <Button 
                        size="sm" 
                        variant="destructive"
                        onClick={() => handleDeleteTobacco(tobacco.id)}
                      >
                        <Trash2 className="h-3 w-3 mr-1" />
                        Delete
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </TabsContent>

          <TabsContent value="flavors">
            <div className="flex justify-between items-center mb-6">
              <h2 className="text-xl font-semibold">Manage Flavors</h2>
              <Button onClick={() => setIsFlavorModalOpen(true)}>
                <Plus className="h-4 w-4 mr-2" />
                Add Flavor
              </Button>
            </div>
            
            <div className="relative mb-6">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-turbo-muted h-4 w-4" />
              <Input
                placeholder="Search flavors by name or tobacco type..."
                value={flavorSearch}
                onChange={(e) => setFlavorSearch(e.target.value)}
                className="pl-10 bg-turbo-card border-border text-turbo-text"
              />
            </div>
            
            <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-4">
              {filteredFlavors.map((flavor) => (
                <Card key={flavor.id} className="bg-turbo-card border-border">
                  <CardContent className="p-4 text-center">
                    <img src={flavor.image} alt={flavor.name} className="w-full h-16 object-cover rounded mb-2" />
                    <h3 className="text-xs font-medium">{flavor.name}</h3>
                    {flavorNameEn(flavor) && (
                      <p className="text-xs text-turbo-muted">{flavorNameEn(flavor)}</p>
                    )}
                    <p className="text-xs text-turbo-muted">
                      {flavor.compatibleTobaccoTypes.join(', ')}
                    </p>
                    <div className="flex gap-1 mt-2">
                      <Button 
                        size="sm" 
                        variant="outline"
                        className="flex-1 text-xs"
                        aria-label={`Edit ${flavor.name}`}
                        onClick={() => handleEditFlavor(flavor)}
                      >
                        <Edit className="h-3 w-3" />
                      </Button>
                      <Button 
                        size="sm" 
                        variant="destructive"
                        className="flex-1 text-xs"
                        aria-label={`Delete ${flavor.name}`}
                        onClick={() => handleDeleteFlavor(flavor.id)}
                      >
                        <Trash2 className="h-3 w-3" />
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </TabsContent>

          <TabsContent value="mixes">
            <div className="flex justify-between items-center mb-6">
              <h2 className="text-xl font-semibold">Manage Recommended Mixes</h2>
              <Button onClick={() => setIsMixModalOpen(true)}>
                <Plus className="h-4 w-4 mr-2" />
                Add Mix
              </Button>
            </div>
            
            <div className="relative mb-6">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-turbo-muted h-4 w-4" />
              <Input
                placeholder="Search mixes by name or category..."
                value={mixSearch}
                onChange={(e) => setMixSearch(e.target.value)}
                className="pl-10 bg-turbo-card border-border text-turbo-text"
              />
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredMixes.map((mix) => (
                <Card key={mix.id} className="bg-turbo-card border-border">
                  <CardContent className="p-4">
                    <img src={mix.mainImage} alt={mix.name} className="w-full h-32 object-cover rounded mb-2" />
                    <h3 className="font-semibold">{mix.name}</h3>
                    <p className="text-amber-400 font-bold">{`${mix.price} Lei`}</p>
                    <p className="text-sm text-turbo-muted">{mix.category}</p>
                    {mix.promoText && (
                      <p className="text-xs text-turbo-muted mt-1">{mix.promoText}</p>
                    )}
                    <div className="flex gap-2 mt-2">
                      <Button 
                        size="sm" 
                        variant="outline"
                        onClick={() => handleEditMix(mix)}
                      >
                        <Edit className="h-3 w-3 mr-1" />
                        Edit
                      </Button>
                      <Button 
                        size="sm" 
                        variant="destructive"
                        onClick={() => handleDeleteMix(mix.id)}
                      >
                        <Trash2 className="h-3 w-3 mr-1" />
                        Delete
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </TabsContent>

          <TabsContent value="community">
            <CommunityMixesAdmin hookahs={hookahs} flavors={flavors} onChanged={publishAndReload} />
          </TabsContent>
        </Tabs>
      </div>

      {/* Hookah Modal */}
      <Dialog open={isHookahModalOpen} onOpenChange={(open) => {
        setIsHookahModalOpen(open);
        if (!open) resetModals();
      }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editingHookah ? 'Edit Hookah' : 'Add New Hookah'}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label htmlFor="hookah-name">Name</Label>
              <Input
                id="hookah-name"
                value={hookahForm.name}
                onChange={(e) => setHookahForm({...hookahForm, name: e.target.value})}
              />
            </div>
            <div>
              <Label htmlFor="hookah-price">Price (Lei)</Label>
              <Input
                id="hookah-price"
                type="number"
                value={hookahForm.price}
                onChange={(e) => setHookahForm({...hookahForm, price: e.target.value})}
                placeholder="Enter price"
              />
            </div>
            <FileUpload
              label="Hookah Image"
              value={hookahForm.image}
              onChange={(base64) => setHookahForm({...hookahForm, image: base64})}
            />
            <div className="space-y-3">
              <Label>Hookah Options</Label>
              <div className="flex items-center space-x-2">
                <Switch
                  checked={hookahForm.hasLED}
                  onCheckedChange={(checked) => setHookahForm({...hookahForm, hasLED: checked})}
                />
                <Label>LED Hookah</Label>
              </div>
              <div className="flex items-center space-x-2">
                <Switch
                  checked={hookahForm.hasColoredWater}
                  onCheckedChange={(checked) => setHookahForm({...hookahForm, hasColoredWater: checked})}
                />
                <Label>Colored Water</Label>
              </div>
              <div className="flex items-center space-x-2">
                <Switch
                  checked={hookahForm.hasAlcohol}
                  onCheckedChange={(checked) => setHookahForm({...hookahForm, hasAlcohol: checked})}
                />
                <Label>Alcohol in Vase</Label>
              </div>
              <div className="flex items-center space-x-2">
                <Switch
                  checked={hookahForm.hasFruits}
                  onCheckedChange={(checked) => setHookahForm({...hookahForm, hasFruits: checked})}
                />
                <Label>Fruits in Vase</Label>
              </div>
            </div>
            <div className="flex items-center space-x-2">
              <Switch
                checked={hookahForm.isActive}
                onCheckedChange={(checked) => setHookahForm({...hookahForm, isActive: checked})}
              />
              <Label>Active</Label>
            </div>
            <div className="flex gap-2">
              <Button onClick={handleCreateHookah} className="flex-1">
                <Save className="h-4 w-4 mr-2" />
                Save
              </Button>
              <Button variant="outline" onClick={() => setIsHookahModalOpen(false)} className="flex-1">
                <X className="h-4 w-4 mr-2" />
                Cancel
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Tobacco Type Modal */}
      <Dialog open={isTobaccoModalOpen} onOpenChange={(open) => {
        setIsTobaccoModalOpen(open);
        if (!open) resetModals();
      }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editingTobacco ? 'Edit Tobacco Type' : 'Add New Tobacco Type'}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label htmlFor="tobacco-name">Name</Label>
              <Input
                id="tobacco-name"
                value={tobaccoForm.name}
                onChange={(e) => setTobaccoForm({...tobaccoForm, name: e.target.value})}
              />
            </div>
            <div>
              <Label htmlFor="tobacco-description">Description</Label>
              <Textarea
                id="tobacco-description"
                aria-describedby="tobacco-description-hint"
                value={tobaccoForm.description}
                onChange={(e) => setTobaccoForm({...tobaccoForm, description: e.target.value})}
              />
              <p id="tobacco-description-hint" className="mt-1 text-xs text-turbo-muted">
                {`Shown on the hookah tiles. Left empty, or just the name, the menu shows: "${TOBACCO_GUIDE[tobaccoForm.type].description}"`}
              </p>
            </div>
            <div>
              <Label htmlFor="tobacco-type">Type</Label>
              <Select
                value={tobaccoForm.type}
                onValueChange={(value: 'virginia' | 'darkblend' | 'cigarleaf' | 'mix') => setTobaccoForm({...tobaccoForm, type: value})}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="virginia">Virginia</SelectItem>
                  <SelectItem value="darkblend">Darkblend</SelectItem>
                  <SelectItem value="cigarleaf">Cigar Leaf</SelectItem>
                  <SelectItem value="mix">Mix</SelectItem>
                </SelectContent>
              </Select>
              {tobaccoForm.type === 'mix' && (
                <p className="text-xs text-blue-400 mt-1">
                  ℹ️ Mix type includes both Darkblend and Virginia tobacco. Default strength range: 3-7.
                </p>
              )}
            </div>
            <div>
              <Label htmlFor="tobacco-image">Image URL</Label>
              <Input
                id="tobacco-image"
                value={tobaccoForm.image}
                onChange={(e) => setTobaccoForm({...tobaccoForm, image: e.target.value})}
              />
            </div>
            <FileUpload
              label="Tobacco Type Image"
              value={tobaccoForm.image}
              onChange={(base64) => setTobaccoForm({...tobaccoForm, image: base64})}
            />
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label htmlFor="tobacco-min-strength">Min Strength</Label>
                <Input
                  id="tobacco-min-strength"
                  type="number"
                  min="1"
                  max="10"
                  value={tobaccoForm.strengthRange.min}
                  onChange={(e) => setTobaccoForm({
                    ...tobaccoForm, 
                    strengthRange: {...tobaccoForm.strengthRange, min: e.target.value}
                  })}
                  placeholder="Min strength"
                />
              </div>
              <div>
                <Label htmlFor="tobacco-max-strength">Max Strength</Label>
                <Input
                  id="tobacco-max-strength"
                  type="number"
                  min="1"
                  max="10"
                  value={tobaccoForm.strengthRange.max}
                  onChange={(e) => setTobaccoForm({
                    ...tobaccoForm, 
                    strengthRange: {...tobaccoForm.strengthRange, max: e.target.value}
                  })}
                  placeholder="Max strength"
                />
              </div>
            </div>
            <div className="flex items-center space-x-2">
              <Switch
                checked={tobaccoForm.isActive}
                onCheckedChange={(checked) => setTobaccoForm({...tobaccoForm, isActive: checked})}
              />
              <Label>Active</Label>
            </div>
            <div className="flex gap-2">
              <Button onClick={handleCreateTobacco} className="flex-1">
                <Save className="h-4 w-4 mr-2" />
                Save
              </Button>
              <Button variant="outline" onClick={() => setIsTobaccoModalOpen(false)} className="flex-1">
                <X className="h-4 w-4 mr-2" />
                Cancel
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Flavor Modal */}
      <Dialog open={isFlavorModalOpen} onOpenChange={(open) => {
        setIsFlavorModalOpen(open);
        if (!open) resetModals();
      }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editingFlavor ? 'Edit Flavor' : 'Add New Flavor'}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label htmlFor="flavor-name">Name</Label>
              <Input
                id="flavor-name"
                value={flavorForm.name}
                onChange={(e) => setFlavorForm({...flavorForm, name: e.target.value})}
              />
            </div>
            <div>
              <Label htmlFor="flavor-name-en">English name (optional)</Label>
              <Input
                id="flavor-name-en"
                aria-describedby="flavor-name-en-hint"
                value={flavorForm.nameEn}
                placeholder={FLAVOR_NAMES_EN[flavorKey(flavorForm.name)] ?? 'e.g. Green apple'}
                onChange={(e) => setFlavorForm({...flavorForm, nameEn: e.target.value})}
              />
              <p id="flavor-name-en-hint" className="mt-1 text-xs text-turbo-muted">
                Shown on the menu above the Romanian name. Leave empty to use the built-in translation shown in the box.
              </p>
            </div>
            <FileUpload
              label="Flavor Image"
              value={flavorForm.image}
              onChange={(base64) => setFlavorForm({...flavorForm, image: base64})}
            />
            <div>
              <Label>Compatible Tobacco Types</Label>
              <div className="flex items-center space-x-4 mt-2">
                <div className="flex items-center space-x-2">
                  <Checkbox
                    id="virginia-compatible"
                    checked={flavorForm.compatibleTobaccoTypes.includes('virginia')}
                    onCheckedChange={(checked) => {
                      if (checked) {
                        setFlavorForm({
                          ...flavorForm,
                          compatibleTobaccoTypes: [...flavorForm.compatibleTobaccoTypes, 'virginia']
                        });
                      } else {
                        setFlavorForm({
                          ...flavorForm,
                          compatibleTobaccoTypes: flavorForm.compatibleTobaccoTypes.filter(t => t !== 'virginia')
                        });
                      }
                    }}
                  />
                  <Label htmlFor="virginia-compatible">Virginia</Label>
                </div>
                <div className="flex items-center space-x-2">
                  <Checkbox
                    id="darkblend-compatible"
                    checked={flavorForm.compatibleTobaccoTypes.includes('darkblend')}
                    onCheckedChange={(checked) => {
                      if (checked) {
                        setFlavorForm({
                          ...flavorForm,
                          compatibleTobaccoTypes: [...flavorForm.compatibleTobaccoTypes, 'darkblend']
                        });
                      } else {
                        setFlavorForm({
                          ...flavorForm,
                          compatibleTobaccoTypes: flavorForm.compatibleTobaccoTypes.filter(t => t !== 'darkblend')
                        });
                      }
                    }}
                  />
                  <Label htmlFor="darkblend-compatible">Darkblend</Label>
                </div>
                <div className="flex items-center space-x-2">
                  <Checkbox
                    id="cigarleaf-compatible"
                    checked={flavorForm.compatibleTobaccoTypes.includes('cigarleaf')}
                    onCheckedChange={(checked) => {
                      if (checked) {
                        setFlavorForm({
                          ...flavorForm,
                          compatibleTobaccoTypes: [...flavorForm.compatibleTobaccoTypes, 'cigarleaf']
                        });
                      } else {
                        setFlavorForm({
                          ...flavorForm,
                          compatibleTobaccoTypes: flavorForm.compatibleTobaccoTypes.filter(t => t !== 'cigarleaf')
                        });
                      }
                    }}
                  />
                  <Label htmlFor="cigarleaf-compatible">Cigar Leaf</Label>
                </div>
              </div>
            </div>
            <div className="flex items-center space-x-2">
              <Switch
                checked={flavorForm.isActive}
                onCheckedChange={(checked) => setFlavorForm({...flavorForm, isActive: checked})}
              />
              <Label>Active</Label>
            </div>
            <div className="flex gap-2">
              <Button onClick={handleCreateFlavor} className="flex-1">
                <Save className="h-4 w-4 mr-2" />
                Save
              </Button>
              <Button variant="outline" onClick={() => setIsFlavorModalOpen(false)} className="flex-1">
                <X className="h-4 w-4 mr-2" />
                Cancel
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Recommended Mix Modal */}
      <Dialog open={isMixModalOpen} onOpenChange={(open) => {
        setIsMixModalOpen(open);
        if (!open) resetModals();
      }}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editingMix ? 'Edit Recommended Mix' : 'Add New Recommended Mix'}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label htmlFor="mix-name">Name</Label>
                <Input
                  id="mix-name"
                  value={mixForm.name}
                  onChange={(e) => setMixForm({...mixForm, name: e.target.value})}
                />
              </div>
              <div>
                <Label htmlFor="mix-price">Price (Lei)</Label>
                <Input
                  id="mix-price"
                  type="number"
                  value={mixForm.price}
                  onChange={(e) => setMixForm({...mixForm, price: e.target.value})}
                  placeholder="Enter price"
                />
              </div>
            </div>
            <div>
              <Label htmlFor="mix-category">Category</Label>
              <Input
                id="mix-category"
                value={mixForm.category}
                onChange={(e) => setMixForm({...mixForm, category: e.target.value})}
              />
            </div>
            <div>
              <Label htmlFor="mix-main-image">Main Image URL</Label>
              <Input
                id="mix-main-image"
                value={mixForm.mainImage}
                onChange={(e) => setMixForm({...mixForm, mainImage: e.target.value})}
              />
            </div>
            <FileUpload
              label="Main Image"
              value={mixForm.mainImage}
              onChange={(base64) => setMixForm({...mixForm, mainImage: base64})}
            />
            <div>
              <Label>Flavor Images</Label>
              {mixForm.flavorImages.map((image, index) => (
                <div key={index} className="mt-3 p-3 border border-border rounded-lg">
                  <div className="flex justify-between items-center mb-2">
                    <span className="text-sm font-medium">{`Flavor Image ${index + 1}`}</span>
                    {mixForm.flavorImages.length > 1 && (
                      <Button 
                        variant="outline" 
                        size="sm"
                        onClick={() => {
                          const newImages = mixForm.flavorImages.filter((_, i) => i !== index);
                          setMixForm({...mixForm, flavorImages: newImages});
                        }}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    )}
                  </div>
                  <FileUpload
                    label=""
                    value={image}
                    onChange={(base64) => {
                      const newImages = [...mixForm.flavorImages];
                      newImages[index] = base64;
                      setMixForm({...mixForm, flavorImages: newImages});
                    }}
                  />
                </div>
              ))}
              <Button 
                variant="outline" 
                size="sm" 
                className="mt-2"
                onClick={() => setMixForm({...mixForm, flavorImages: [...mixForm.flavorImages, '']})}
              >
                <Plus className="h-4 w-4 mr-2" />
                Add Flavor Image
              </Button>
            </div>
            <div>
              <Label htmlFor="mix-bg-color">Background Color</Label>
              <Select 
                value={mixForm.bgColor} 
                onValueChange={(value) => setMixForm({...mixForm, bgColor: value})}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="bg-teal-500">Teal</SelectItem>
                  <SelectItem value="bg-blue-500">Blue</SelectItem>
                  <SelectItem value="bg-purple-500">Purple</SelectItem>
                  <SelectItem value="bg-green-500">Green</SelectItem>
                  <SelectItem value="bg-orange-500">Orange</SelectItem>
                  <SelectItem value="bg-red-500">Red</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label htmlFor="mix-promo-text">Promotional Text (Optional)</Label>
              <Textarea
                id="mix-promo-text"
                value={mixForm.promoText}
                onChange={(e) => setMixForm({...mixForm, promoText: e.target.value})}
                placeholder="Special offer or promotional message..."
              />
            </div>
            <div>
              <Label htmlFor="mix-contents">What's in it (optional)</Label>
              <Input
                id="mix-contents"
                aria-describedby="mix-contents-hint"
                value={mixForm.contents}
                placeholder="e.g. Blueberry, raspberry and mint"
                onChange={(e) => setMixForm({...mixForm, contents: e.target.value})}
              />
              <p id="mix-contents-hint" className="mt-1 text-xs text-turbo-muted">
                Shown on the mix card instead of the promotional text. Leave empty to keep the mix a surprise (Turbo Mix).
              </p>
            </div>
            <div className="flex items-center space-x-2">
              <Switch
                checked={mixForm.isActive}
                onCheckedChange={(checked) => setMixForm({...mixForm, isActive: checked})}
              />
              <Label>Active</Label>
            </div>
            <div className="flex gap-2">
              <Button onClick={handleCreateMix} className="flex-1">
                <Save className="h-4 w-4 mr-2" />
                Save
              </Button>
              <Button variant="outline" onClick={() => setIsMixModalOpen(false)} className="flex-1">
                <X className="h-4 w-4 mr-2" />
                Cancel
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
      
      <nav className="fixed bottom-0 left-0 right-0 bg-turbo-card border-t border-border z-50">
        <div className="flex justify-around items-center h-16">
          <button
            onClick={() => setActiveTab('hookahs')}
            className={`flex flex-col items-center justify-center flex-1 h-full transition-colors ${
              activeTab === 'hookahs' ? 'text-turbo-text' : 'text-turbo-muted'
            }`}
          >
            <Flame className="h-5 w-5 mb-1" />
            <span className="text-xs">Hookahs</span>
          </button>
          <button
            onClick={() => setActiveTab('tobacco')}
            className={`flex flex-col items-center justify-center flex-1 h-full transition-colors ${
              activeTab === 'tobacco' ? 'text-turbo-text' : 'text-turbo-muted'
            }`}
          >
            <Leaf className="h-5 w-5 mb-1" />
            <span className="text-xs">Tobacco</span>
          </button>
          <button
            onClick={() => setActiveTab('flavors')}
            className={`flex flex-col items-center justify-center flex-1 h-full transition-colors ${
              activeTab === 'flavors' ? 'text-turbo-text' : 'text-turbo-muted'
            }`}
          >
            <Droplets className="h-5 w-5 mb-1" />
            <span className="text-xs">Flavors</span>
          </button>
          <button
            onClick={() => setActiveTab('mixes')}
            className={`flex flex-col items-center justify-center flex-1 h-full transition-colors ${
              activeTab === 'mixes' ? 'text-turbo-text' : 'text-turbo-muted'
            }`}
          >
            <Sparkles className="h-5 w-5 mb-1" />
            <span className="text-xs">Mixes</span>
          </button>
          <button
            onClick={() => setActiveTab('community')}
            className={`flex flex-col items-center justify-center flex-1 h-full transition-colors ${
              activeTab === 'community' ? 'text-turbo-text' : 'text-turbo-muted'
            }`}
          >
            <Users className="h-5 w-5 mb-1" />
            <span className="text-xs">Community</span>
          </button>
        </div>
      </nav>
    </div>
  );
};

export default MenuManagement;
