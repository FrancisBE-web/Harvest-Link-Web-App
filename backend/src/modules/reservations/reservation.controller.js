import {
  createReservation,
  getMyReservations,
  rolloverReservation,
  releaseReservation,
} from "./reservation.services.js";

export const createReservationController = async (req, res, next) => {
  try {
    const { batchId } = req.params;
    const { quantity } = req.body;

    const buyerId = req.user.id;

    const reservation = await createReservation({
      batchId,
      buyerId,
      quantity,
    });

    return res.status(201).json({
      success: true,
      message: "Reservation created successfully",
      data: reservation,
    });
  } catch (error) {
    next(error);
  }
};


export const getMyReservationsController = async (req, res, next) => {
  try {
    const buyerId = req.user.id;

    const reservations = await getMyReservations(buyerId);

    return res.status(200).json({
      success: true,
      message: "Your reservations retrieved successfully",
      data: reservations,
    });
  } catch (error) {
    next(error);
  }
};



export const rolloverReservationController = async (req, res, next) => {
  try {
    const { reservationId } = req.params;
    const buyerId = req.user.id;

    const newReservation = await rolloverReservation(
      reservationId,
      buyerId
    );

    return res.status(200).json({
      success: true,
      message: "Reservation rolled over successfully",
      data: newReservation,
    });
  } catch (error) {
    next(error);
  }
};


export const releaseReservationController = async (req, res, next) => {
  try {
    const { reservationId } = req.params;
    const buyerId = req.user.id;

    const reservation = await releaseReservation(
      reservationId,
      buyerId
    );

    return res.status(200).json({
      success: true,
      message: "Reservation released successfully",
      data: reservation,
    });
  } catch (error) {
    next(error);
  }
};