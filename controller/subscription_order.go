package controller

import (
	"errors"
	"fmt"
	"net/url"
	"strconv"
	"strings"
	"time"

	"github.com/Calcium-Ion/go-epay/epay"
	"github.com/QuantumNous/new-api/common"
	"github.com/QuantumNous/new-api/logger"
	"github.com/QuantumNous/new-api/model"
	"github.com/QuantumNous/new-api/service"
	"github.com/QuantumNous/new-api/setting"
	"github.com/QuantumNous/new-api/setting/operation_setting"
	"github.com/gin-gonic/gin"
	"github.com/shopspring/decimal"
	"github.com/stripe/stripe-go/v81"
	stripeprice "github.com/stripe/stripe-go/v81/price"
	"github.com/thanhpk/randstr"
)

const (
	epayMethodPrefix = "epay:"
	// Payment gateways refuse smaller amounts.
	minOnlinePayment = 0.01
)

type subscriptionQuoteRequest struct {
	Action string `json:"action"`
	PlanId int    `json:"plan_id"`
	Period string `json:"period"`
}

type subscriptionOrderRequest struct {
	subscriptionQuoteRequest
	PaymentMethod string `json:"payment_method"`
	// ExpectedAmount is the price the user confirmed.
	ExpectedAmount float64 `json:"expected_amount"`
	AcceptTerms    bool    `json:"accept_terms"`
}

type paymentMethodOption struct {
	Type string `json:"type"`
	Name string `json:"name"`
	// Charge is what the gateway collects, in Currency. Left out when the
	// gateway decides on it.
	Charge   float64 `json:"charge,omitempty"`
	Currency string  `json:"currency,omitempty"`
}

// epayCharge converts a USD amount: the gateway charges in CNY, at the
// exchange rate top-ups use.
func epayCharge(amount decimal.Decimal) decimal.Decimal {
	return amount.Mul(decimal.NewFromFloat(operation_setting.Price)).Round(2)
}

// subscriptionPaymentMethods lists the ways the quote can be paid now.
func subscriptionPaymentMethods(quote *model.SubscriptionQuote) []paymentMethodOption {
	methods := []paymentMethodOption{}
	if quote.Plan == nil || quote.Plan.AllowBalancePay == nil || *quote.Plan.AllowBalancePay {
		methods = append(methods, paymentMethodOption{Type: model.PaymentMethodBalance, Name: "Balance"})
	}
	if quote.Amount < minOnlinePayment {
		return methods
	}
	if isEpayTopUpEnabled() {
		charge := epayCharge(decimal.NewFromFloat(quote.Amount).Round(2)).InexactFloat64()
		for _, method := range operation_setting.PayMethods {
			switch method["type"] {
			case "", model.PaymentMethodStripe, model.PaymentMethodCreem, model.PaymentMethodWaffo, model.PaymentMethodWaffoPancake:
			default:
				methods = append(methods, paymentMethodOption{
					Type: epayMethodPrefix + method["type"], Name: method["name"], Charge: charge, Currency: "CNY",
				})
			}
		}
	}
	if isStripeTopUpEnabled() {
		methods = append(methods, paymentMethodOption{Type: model.PaymentMethodStripe, Name: "Stripe"})
	}
	if isWaffoPancakeTopUpEnabled() {
		methods = append(methods, paymentMethodOption{Type: model.PaymentMethodWaffoPancake, Name: "Waffo Pancake"})
	}
	// A Creem product has a fixed price: it can only sell the period it was
	// created for, not a price difference.
	if isPaymentComplianceConfirmed() && setting.CreemApiKey != "" && (setting.CreemWebhookSecret != "" || setting.CreemTestMode) &&
		quote.Plan != nil && quote.Plan.CreemProductId != "" && quote.Period == quote.Plan.DefaultPeriod() &&
		(quote.Action == model.OrderTypeNew || quote.Action == model.OrderTypeRenew) {
		methods = append(methods, paymentMethodOption{Type: model.PaymentMethodCreem, Name: "Creem"})
	}
	return methods
}

// QuoteSubscriptionOrder shows what a purchase costs and changes.
func QuoteSubscriptionOrder(c *gin.Context) {
	if !requirePaymentCompliance(c) {
		return
	}
	var req subscriptionQuoteRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		common.ApiErrorT(c, "Invalid parameters")
		return
	}
	userId := c.GetInt("id")
	quote, err := model.QuoteSubscription(userId, req.Action, req.PlanId, req.Period)
	if err != nil {
		common.ApiError(c, err)
		return
	}
	balance, err := model.GetUserQuota(userId, true)
	if err != nil {
		common.ApiError(c, err)
		return
	}
	common.ApiSuccess(c, struct {
		*model.SubscriptionQuote
		Balance       int                   `json:"balance"`
		BalanceEnough bool                  `json:"balance_enough"`
		Methods       []paymentMethodOption `json:"methods"`
	}{quote, balance, balance >= quote.AmountQuota, subscriptionPaymentMethods(quote)})
}

// CreateSubscriptionOrder buys, renews, upgrades or converts a subscription,
// or buys the VIP membership.
func CreateSubscriptionOrder(c *gin.Context) {
	if !requirePaymentCompliance(c) {
		return
	}
	var req subscriptionOrderRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		common.ApiErrorT(c, "Invalid parameters")
		return
	}
	if !req.AcceptTerms {
		common.ApiErrorT(c, "Confirm that subscriptions cannot be refunded or downgraded")
		return
	}
	userId := c.GetInt("id")
	if req.PaymentMethod == model.PaymentMethodBalance {
		order, err := model.PurchaseWithBalance(userId, req.Action, req.PlanId, req.Period, req.ExpectedAmount)
		if err != nil {
			common.ApiError(c, err)
			return
		}
		common.ApiSuccess(c, gin.H{"status": order.Status, "trade_no": order.TradeNo})
		return
	}

	quote, err := model.QuoteSubscription(userId, req.Action, req.PlanId, req.Period)
	if err != nil {
		common.ApiError(c, err)
		return
	}
	amount := decimal.NewFromFloat(quote.Amount).Round(2)
	if !amount.Equal(decimal.NewFromFloat(req.ExpectedAmount).Round(2)) {
		common.ApiError(c, model.ErrOrderAmountChanged)
		return
	}
	available := false
	for _, method := range subscriptionPaymentMethods(quote) {
		available = available || method.Type == req.PaymentMethod
	}
	if !available {
		common.ApiErrorT(c, "Payment method does not exist")
		return
	}
	user, err := model.GetUserById(userId, false)
	if err != nil {
		common.ApiError(c, err)
		return
	}
	var reply gin.H
	switch req.PaymentMethod {
	case model.PaymentMethodStripe:
		reply, err = startStripeSubscription(user, quote, amount)
	case model.PaymentMethodWaffoPancake:
		reply, err = startWaffoPancakeSubscription(c, user, quote, amount)
	case model.PaymentMethodCreem:
		reply, err = startCreemSubscription(c, user, quote)
	default:
		reply, err = startEpaySubscription(user, quote, strings.TrimPrefix(req.PaymentMethod, epayMethodPrefix), amount)
	}
	if err != nil {
		logger.LogError(c.Request.Context(), common.LogText("failed to start a subscription payment user_id=%d plan_id=%d method=%s error=%q", userId, quote.PlanId, req.PaymentMethod, err.Error()))
		var message *common.Message
		if errors.As(err, &message) {
			common.ApiError(c, message)
			return
		}
		common.ApiErrorT(c, "Failed to start payment")
		return
	}
	reply["status"] = common.TopUpStatusPending
	common.ApiSuccess(c, reply)
}

func orderTitle(quote *model.SubscriptionQuote) string {
	if quote.Plan == nil {
		return operation_setting.GetVipSetting().Name
	}
	return quote.Plan.Title
}

func startEpaySubscription(user *model.User, quote *model.SubscriptionQuote, method string, amount decimal.Decimal) (gin.H, error) {
	client := GetEpayClient()
	if client == nil {
		return nil, common.NewMessage("Payment information has not been configured by administrator")
	}
	callback := service.GetCallbackAddress()
	returnUrl, err := url.Parse(callback + "/api/subscription/epay/return")
	if err != nil {
		return nil, common.NewMessage("Callback URL configuration error")
	}
	notifyUrl, err := url.Parse(callback + "/api/subscription/epay/notify")
	if err != nil {
		return nil, common.NewMessage("Callback URL configuration error")
	}
	money := epayCharge(amount)
	if money.LessThan(decimal.NewFromFloat(minOnlinePayment)) {
		return nil, common.NewMessage("Payment amount is too low")
	}
	tradeNo := fmt.Sprintf("SUBUSR%dNO%s%d", user.Id, common.GetRandomString(6), time.Now().Unix())
	if _, err := quote.CreatePendingOrder(user.Id, tradeNo, method, model.PaymentProviderEpay); err != nil {
		return nil, err
	}
	uri, params, err := client.Purchase(&epay.PurchaseArgs{
		Type: method, ServiceTradeNo: tradeNo, Name: "SUB:" + orderTitle(quote), Money: money.StringFixed(2),
		Device: epay.PC, NotifyUrl: notifyUrl, ReturnUrl: returnUrl,
	})
	if err != nil {
		_ = model.ExpireSubscriptionOrder(tradeNo, model.PaymentProviderEpay)
		return nil, err
	}
	return gin.H{"trade_no": tradeNo, "form": gin.H{"url": uri, "params": params}}, nil
}

// startStripeSubscription charges once: there is no automatic renewal. The
// top-up price gives the currency and what one USD of quota costs in it.
func startStripeSubscription(user *model.User, quote *model.SubscriptionQuote, amount decimal.Decimal) (gin.H, error) {
	prices := stripeprice.Client{B: stripe.GetBackend(stripe.APIBackend), Key: setting.StripeApiSecret}
	unit, err := prices.Get(setting.StripePriceId, nil)
	if err != nil {
		return nil, err
	}
	minor := amount.Mul(decimal.NewFromInt(unit.UnitAmount)).Round(0).IntPart()
	if minor <= 0 {
		return nil, common.NewMessage("Payment amount is too low")
	}
	checkout, err := createStripeCheckoutSession(&stripe.CheckoutSessionParams{
		SuccessURL: stripe.String(paymentReturnPath("/subscription?pay=success")),
		CancelURL:  stripe.String(paymentReturnPath("/subscription?pay=cancel")),
		Mode:       stripe.String(string(stripe.CheckoutSessionModePayment)),
		LineItems: []*stripe.CheckoutSessionLineItemParams{{
			Quantity: stripe.Int64(1),
			PriceData: &stripe.CheckoutSessionLineItemPriceDataParams{
				Currency: stripe.String(string(unit.Currency)), UnitAmount: stripe.Int64(minor),
				ProductData: &stripe.CheckoutSessionLineItemPriceDataProductDataParams{Name: stripe.String(orderTitle(quote))},
			},
		}},
	}, user.StripeCustomer, user.Email)
	if err != nil {
		return nil, err
	}
	order, err := quote.CreatePendingOrder(user.Id, stripeTradeNo(checkout.ID), model.PaymentMethodStripe, model.PaymentProviderStripe)
	if err != nil {
		return nil, err
	}
	return gin.H{"trade_no": order.TradeNo, "redirect_url": checkout.URL}, nil
}

func startWaffoPancakeSubscription(c *gin.Context, user *model.User, quote *model.SubscriptionQuote, amount decimal.Decimal) (gin.H, error) {
	product := setting.WaffoPancakeProductID
	if quote.Plan != nil && strings.TrimSpace(quote.Plan.WaffoPancakeProductId) != "" {
		product = quote.Plan.WaffoPancakeProductId
	}
	// The prefix makes WaffoPancakeWebhook complete a subscription order.
	tradeNo := fmt.Sprintf("WAFFO_PANCAKE_SUB-%d-%d-%s", user.Id, time.Now().UnixMilli(), randstr.String(6))
	order, err := quote.CreatePendingOrder(user.Id, tradeNo, model.PaymentMethodWaffoPancake, model.PaymentProviderWaffoPancake)
	if err != nil {
		return nil, err
	}
	session, err := service.CreateWaffoPancakeCheckoutSession(c.Request.Context(), &service.WaffoPancakeCreateSessionParams{
		ProductID: product, BuyerIdentity: service.WaffoPancakeBuyerIdentityFromUserID(user.Id),
		PriceSnapshot: &service.WaffoPancakePriceSnapshot{Amount: amount.StringFixed(2), TaxCategory: "saas"},
		BuyerEmail:    getWaffoPancakeBuyerEmail(user), ExpiresInSeconds: common.GetPointer(45 * 60), OrderMerchantExternalID: tradeNo,
	})
	if err != nil {
		order.Status = common.TopUpStatusFailed
		_ = order.Update()
		return nil, err
	}
	return gin.H{"trade_no": tradeNo, "redirect_url": session.CheckoutURL}, nil
}

func startCreemSubscription(c *gin.Context, user *model.User, quote *model.SubscriptionQuote) (gin.H, error) {
	tradeNo := "sub_ref_" + common.Sha1([]byte(randstr.String(16)+strconv.Itoa(user.Id)+time.Now().String()))
	if _, err := quote.CreatePendingOrder(user.Id, tradeNo, model.PaymentMethodCreem, model.PaymentProviderCreem); err != nil {
		return nil, err
	}
	link, err := genCreemLink(c.Request.Context(), tradeNo, &CreemProduct{
		ProductId: quote.Plan.CreemProductId, Name: quote.Plan.Title, Price: quote.Amount, Currency: "USD",
	}, user.Email, user.Username)
	if err != nil {
		_ = model.ExpireSubscriptionOrder(tradeNo, model.PaymentProviderCreem)
		return nil, err
	}
	return gin.H{"trade_no": tradeNo, "redirect_url": link}, nil
}
