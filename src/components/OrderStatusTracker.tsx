import React, { useEffect, useRef, useState } from 'react';
import { X, Clock, CheckCircle2, Coffee, ChevronDown, ChevronUp } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { useOrderTracking } from '@/contexts/OrderTrackingContext';
import { cn } from '@/lib/utils';
import { useLocation } from 'react-router-dom';
import { isSaveFavoriteMode } from '@/services/saveFavoriteMode';
import { formatItemName, lineTotal } from '@/services/orderItemLine';
import { formatLei } from '@/services/drinkCart';
import { flavorLineEn } from '@/services/flavorNames';
import { ShishaMasterCall } from '@/components/ShishaMasterCall';

export const OrderStatusTracker: React.FC = () => {
  const { activeOrders, removeOrder } = useOrderTracking();
  const [expandedOrder, setExpandedOrder] = useState<string | null>(null);
  const [stackOpen, setStackOpen] = useState(false);
  const location = useLocation();
  const ref = useRef<HTMLDivElement>(null);

  // Save mode orders nothing, so an order card there would only confuse.
  const visible = activeOrders.length > 0 && !isSaveFavoriteMode(location.pathname);

  // Publishes the card stack's height as --order-tracker-h, so a page can pad
  // its bottom and the end of the menu is not hidden behind the cards.
  useEffect(() => {
    const el = ref.current;
    if (!visible || !el) return;
    const root = document.documentElement;
    const publish = () => root.style.setProperty('--order-tracker-h', `${Math.round(el.getBoundingClientRect().height)}px`);
    publish();
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(publish);
    observer?.observe(el);
    return () => {
      observer?.disconnect();
      root.style.removeProperty('--order-tracker-h');
    };
  }, [visible]);

  if (!visible) return null;
  
  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'pending':
        return <Clock className="h-5 w-5 text-yellow-500" />;
      case 'confirmed':
        return <Clock className="h-5 w-5 text-blue-500" />;
      case 'preparing':
        return <Coffee className="h-5 w-5 text-orange-500" />;
      case 'ready':
        return <CheckCircle2 className="h-5 w-5 text-green-500" />;
      case 'completed':
        return <CheckCircle2 className="h-5 w-5 text-green-500" />;
      default:
        return <Clock className="h-5 w-5 text-gray-500" />;
    }
  };
  
  const getStatusColor = (status: string) => {
    switch (status) {
      case 'pending': return 'bg-yellow-500';
      case 'confirmed': return 'bg-blue-500';
      case 'preparing': return 'bg-orange-500';
      case 'ready': return 'bg-green-500';
      case 'completed': return 'bg-green-500';
      default: return 'bg-gray-500';
    }
  };

  const getStatusText = (status: string) => {
    switch (status) {
      case 'pending': return 'Pending';
      case 'confirmed': return 'Confirmed';
      case 'preparing': return 'Preparing';
      case 'ready': return 'Ready';
      case 'completed': return 'Completed';
      default: return 'Unknown';
    }
  };

  const formatOrderId = (orderId: string) => {
    return orderId.substring(0, 8).toUpperCase();
  };

  const toggleOrderDetails = (orderId: string) => {
    setExpandedOrder(expandedOrder === orderId ? null : orderId);
  };

  // Several live orders stacked to ~30% of a phone: they collapse to one
  // summary card that expands on tap.
  const several = activeOrders.length > 1;
  const latest = activeOrders.reduce((a, b) => (b.timestamp > a.timestamp ? b : a));
  const shown = several && !stackOpen ? [] : activeOrders;

  return (
    <div
      ref={ref}
      data-testid="order-status-tracker"
      // Above the bottom bar, never over it: StickyFooter publishes its height.
      style={{ bottom: 'var(--order-footer-h, 0px)' }}
      className="fixed left-0 right-0 z-50 pb-2 px-4 flex flex-col gap-2 max-h-[60vh] overflow-y-auto"
    >
      {several && (
        <Card className="bg-turbo-card border border-primary shadow-lg">
          <CardContent className="p-0">
            <button
              type="button"
              aria-expanded={stackOpen}
              onClick={() => setStackOpen((open) => !open)}
              className="flex min-h-11 w-full items-center gap-2 rounded-lg px-4 py-2 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {getStatusIcon(latest.status)}
              <span className="flex-1 font-medium">{`${activeOrders.length} orders · latest: ${getStatusText(latest.status)}`}</span>
              {stackOpen ? <ChevronUp className="h-4 w-4" aria-hidden="true" /> : <ChevronDown className="h-4 w-4" aria-hidden="true" />}
            </button>
          </CardContent>
        </Card>
      )}
      {shown.map(order => (
        <Card 
          key={order.orderId}
          className={cn(
            "bg-turbo-card border shadow-lg",
            order.status === 'completed' ? "border-green-500" : "border-primary"
          )}
        >
          <CardContent className="p-3">
            <div className="flex justify-between items-center mb-2">
              <div className="flex items-center gap-2">
                {getStatusIcon(order.status)}
                <span className="font-medium">{`Order #${formatOrderId(order.orderId)}`}</span>
              </div>
              
              <div className="flex items-center">
                <Button 
                  variant="ghost" 
                  size="icon" 
                  className="h-11 w-11"
                  aria-expanded={expandedOrder === order.orderId}
                  aria-label={expandedOrder === order.orderId ? 'Hide order details' : 'Show order details'}
                  onClick={() => toggleOrderDetails(order.orderId)}
                >
                  {expandedOrder === order.orderId ? (
                    <ChevronUp className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <ChevronDown className="h-4 w-4" aria-hidden="true" />
                  )}
                </Button>
                
                <Button 
                  variant="ghost" 
                  size="icon" 
                  className="h-11 w-11"
                  aria-label="Dismiss order"
                  onClick={() => removeOrder(order.orderId)}
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </Button>
              </div>
            </div>
            
            <div className="w-full bg-muted rounded-full h-2.5">
              <div 
                className={cn(
                  "h-2.5 rounded-full transition-all duration-1000",
                  getStatusColor(order.status)
                )}
                style={{ 
                  width: order.status === 'pending' ? '20%' : 
                         order.status === 'confirmed' ? '40%' : 
                         order.status === 'preparing' ? '60%' : 
                         order.status === 'ready' ? '80%' : '100%' 
                }}
              />
            </div>
            
            <div className="mt-2 text-sm text-turbo-muted">
              Status: <span className="font-medium">{getStatusText(order.status)}</span>
            </div>
            
            {/* Order details section */}
            {expandedOrder === order.orderId && (
              <div className="mt-3 pt-3 border-t border-border">
                <div className="text-sm mb-2">
                  {order.customerInfo.table && (
                    <div className="font-medium">{`Table: ${order.customerInfo.table}`}</div>
                  )}
                  {order.customerInfo.name && (
                    <div>{`Name: ${order.customerInfo.name}`}</div>
                  )}
                  <div className="text-right font-bold">{`Total: ${formatLei(order.total)}`}</div>
                </div>
                
                <div className="space-y-2 mt-3">
                  <h4 className="text-xs font-medium uppercase text-turbo-muted">Order Items:</h4>
                  <ul className="text-sm space-y-2">
                    {order.items.map((item, index) => (
                      <li key={index} className="flex justify-between">
                        <div>
                          <span className="font-medium">{formatItemName(item)}</span>
                          {item.type === 'custom' && item.flavors && (
                            <div className="text-xs text-turbo-muted">
                              {item.tobaccoType && (
                                <span className="capitalize">{`${item.tobaccoType} tobacco • `}</span>
                              )}
                              <span>{item.flavors.map(flavorLineEn).join(', ')}</span>
                            </div>
                          )}
                        </div>
                        <span>{formatLei(lineTotal(item))}</span>
                      </li>
                    ))}
                  </ul>
                </div>
                
                <div className="mt-3 text-xs text-turbo-muted">
                  {`Ordered at: ${new Date(order.timestamp).toLocaleString()}`}
                </div>
                {/* Shisha menu only: renders nothing elsewhere. */}
                <ShishaMasterCall variant="inline" />
              </div>
            )}
          </CardContent>
        </Card>
      ))}
    </div>
  );
};
