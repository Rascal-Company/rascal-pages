import type { Instrumentation } from "next";
import { sendAlert } from "@/src/lib/alert";

/** Käsittelemättömät palvelinvirheet (sivut, server actionit ja rajapinnat) Slackiin. */
export const onRequestError: Instrumentation.onRequestError = async (error, request, context) => {
  // Reitin malli riittää: todellinen osoite voi sisältää tunnisteita tai kävijän tietoja.
  await sendAlert(`${request.method} ${context.routePath}`, error, context.routeType);
};
